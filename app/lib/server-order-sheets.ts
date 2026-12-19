import { env } from "cloudflare:workers";
import {orderSheetColumns, orderSheetRows, sheetInitialRequests} from "./order-sheet-model";
import { normalizeProductMeasurements, type SeikoOrder } from "./order-domain";
import type { Actor } from "./server-erp-auth";
type DB=Pick<NonNullable<typeof env.DB>,"prepare"|"batch">;
type Link={people_sheet_id:number;order_id:string;spreadsheet_id:string|null;spreadsheet_url:string|null;status:string;synced_at:string|null;checked_at:string|null;error:string|null;lease_token:string|null;lease_until:string|null;created_by:string};
type Connection={ciphertext:string;iv:string;account_email:string};
type Token={refreshToken:string;subject:string;email:string};
export class SheetError extends Error { constructor(message:string,public status=409,public code?:string){super(message);} }
const scope="https://www.googleapis.com/auth/drive.file openid email";
const callbackPath="/api/erp/order-sheets/callback";
const b64=(b:ArrayBuffer|Uint8Array)=>Buffer.from(b instanceof Uint8Array?b:new Uint8Array(b)).toString("base64url");
function config(){return {clientId:(process.env.GOOGLE_SHEETS_CLIENT_ID||process.env.GOOGLE_CLIENT_ID||"").trim(),clientSecret:(process.env.GOOGLE_SHEETS_CLIENT_SECRET||process.env.GOOGLE_CLIENT_SECRET||"").trim(),secret:(process.env.JINAM_CONNECTOR_ENCRYPTION_KEY||"").trim()};}
function requireConfig(){const c=config();if(!c.clientId||!c.clientSecret||c.secret.length<32)throw new SheetError("Google Sheets needs its server connection configured by the owner. Your saved order records remain available.",503);return c;}
async function cipherKey(){return crypto.subtle.importKey("raw",await crypto.subtle.digest("SHA-256",new TextEncoder().encode(requireConfig().secret)),"AES-GCM",false,["encrypt","decrypt"]);}
async function encrypt(value:Token){const iv=crypto.getRandomValues(new Uint8Array(12));return {ciphertext:b64(await crypto.subtle.encrypt({name:"AES-GCM",iv},await cipherKey(),new TextEncoder().encode(JSON.stringify(value)))),iv:b64(iv)};}
async function decrypt(row:Connection):Promise<Token>{return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:Buffer.from(row.iv,"base64url")},await cipherKey(),Buffer.from(row.ciphertext,"base64url"))));}
export async function sheetConnectionStatus(db:DB){const c=config(),row=await db.prepare("SELECT account_email FROM seiko_google_connections WHERE business_id='seiko'").first<{account_email:string}>();return {configured:Boolean(c.clientId&&c.clientSecret&&c.secret.length>=32),connected:Boolean(row),accountEmail:row?.account_email||""};}
export async function beginSheetConnection(db:DB,actor:Actor,request:Request){
 const c=requireConfig(),state=b64(crypto.getRandomValues(new Uint8Array(32))),verifier=b64(crypto.getRandomValues(new Uint8Array(48)));
 await db.prepare("DELETE FROM seiko_google_oauth_states WHERE expires_at<? OR used_at IS NOT NULL").bind(new Date().toISOString()).run();
 await db.prepare("INSERT INTO seiko_google_oauth_states(state,actor_id,verifier,expires_at) VALUES(?,?,?,?)").bind(state,actor.userId,verifier,new Date(Date.now()+600000).toISOString()).run();
 const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");url.search=new URLSearchParams({client_id:c.clientId,redirect_uri:new URL(callbackPath,request.url).href,response_type:"code",scope,access_type:"offline",prompt:"consent",state,code_challenge:b64(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier))),code_challenge_method:"S256"}).toString();return url.href;
}
export async function finishSheetConnection(db:DB,actor:Actor,request:Request){
 const c=requireConfig(),url=new URL(request.url),state=url.searchParams.get("state"),code=url.searchParams.get("code");if(!state||!code||url.searchParams.get("error"))throw new SheetError("Google Sheets authorization was cancelled or incomplete.");
 const row=await db.prepare("SELECT verifier FROM seiko_google_oauth_states WHERE state=? AND actor_id=? AND used_at IS NULL AND expires_at>?").bind(state,actor.userId,new Date().toISOString()).first<{verifier:string}>();if(!row)throw new SheetError("This Google connection request expired. Start again from the order workspace.");
 const consumed=await db.prepare("UPDATE seiko_google_oauth_states SET used_at=? WHERE state=? AND actor_id=? AND used_at IS NULL").bind(new Date().toISOString(),state,actor.userId).run();if(!consumed.meta.changes)throw new SheetError("This connection request was already used.");
 const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({client_id:c.clientId,client_secret:c.clientSecret,redirect_uri:new URL(callbackPath,request.url).href,code,code_verifier:row.verifier,grant_type:"authorization_code"}),signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw new SheetError("Google did not complete authorization. Reconnect from the order workspace.");
 const token=await response.json() as {access_token?:string;refresh_token?:string;scope?:string};if(!token.access_token||!token.refresh_token||!token.scope?.split(" ").includes("https://www.googleapis.com/auth/drive.file"))throw new SheetError("Approve access to the order sheets and reconnect to enable updates.");
 const identityResponse=await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:`Bearer ${token.access_token}`},signal:AbortSignal.timeout(25000)});if(!identityResponse.ok)throw new SheetError("Google account could not be verified.");
 const identity=await identityResponse.json() as {sub?:string;email?:string};if(!identity.sub||!identity.email)throw new SheetError("Google account identity was missing.");
 const old=await db.prepare("SELECT ciphertext,iv,account_email FROM seiko_google_connections WHERE business_id='seiko'").first<Connection>();if(old&&(await decrypt(old)).subject!==identity.sub)throw new SheetError("Reconnect the same Google account that owns the existing order sheets.");
 const encrypted=await encrypt({refreshToken:token.refresh_token,subject:identity.sub,email:identity.email});await db.prepare("INSERT INTO seiko_google_connections(business_id,ciphertext,iv,account_email,connected_by,updated_at) VALUES('seiko',?,?,?,?,?) ON CONFLICT(business_id) DO UPDATE SET ciphertext=excluded.ciphertext,iv=excluded.iv,account_email=excluded.account_email,connected_by=excluded.connected_by,updated_at=excluded.updated_at").bind(encrypted.ciphertext,encrypted.iv,identity.email,actor.email,new Date().toISOString()).run();
}
const SHEET_REAUTH_MESSAGE = "Google Sheets access ended. The owner must reconnect the Google account.";
async function accessToken(db:DB){const c=requireConfig(),row=await db.prepare("SELECT ciphertext,iv,account_email FROM seiko_google_connections WHERE business_id='seiko'").first<Connection>();if(!row)throw new SheetError(SHEET_REAUTH_MESSAGE,409,"SHEET_REAUTH_REQUIRED");const token=await decrypt(row);const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({client_id:c.clientId,client_secret:c.clientSecret,refresh_token:token.refreshToken,grant_type:"refresh_token"}),signal:AbortSignal.timeout(25000)});const result=await response.json().catch(()=>null) as {access_token?:string;error?:string}|null;if(result?.error==="invalid_grant")throw new SheetError(SHEET_REAUTH_MESSAGE,409,"SHEET_REAUTH_REQUIRED");if(!response.ok||!result?.access_token)throw new SheetError("Google Sheets could not refresh access. The last saved records remain available.",503);return result.access_token;}
async function google(token:string,url:string,body?:unknown){const r=await fetch(url,{method:body?"POST":"GET",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});if(!r.ok)throw new SheetError(r.status===404||r.status===403?"The linked Google Sheet is unavailable. Check that the connected account still has file access.":"Google Sheets is temporarily unavailable. Retry sync; the last saved records remain safe.",503);return r.json();}
export async function orderSheetLink(db:DB,id:string){
 let row=await db.prepare("SELECT * FROM seiko_order_sheets WHERE order_id=?").bind(id).first<Link>();if(row)return row;
 // Portable business backups retain the public sheet link with the order. OAuth
 // credentials are reconnected separately; no secret is added to a business export.
 const source=await db.prepare("SELECT document_json FROM erp_orders WHERE id=? AND business_id='seiko'").bind(id).first<{document_json:string}>();const sheet=source?JSON.parse(source.document_json).googleSheet:null;
 if(sheet?.id&&sheet?.url&&/^[a-zA-Z0-9_-]{3,200}$/.test(sheet.id)){
 await db.prepare("INSERT INTO seiko_order_sheets(order_id,spreadsheet_id,spreadsheet_url,people_sheet_id,status,created_by) VALUES(?,?,?,?,'ready','restored-order-link') ON CONFLICT(order_id) DO NOTHING").bind(id,sheet.id,sheet.url,sheet.peopleSheetId||0).run();row=await db.prepare("SELECT * FROM seiko_order_sheets WHERE order_id=?").bind(id).first<Link>();}
 return row;
}
async function claim(db:DB,id:string,actor:Actor){const token=crypto.randomUUID(),now=new Date().toISOString();const r=await db.prepare("INSERT INTO seiko_order_sheets(order_id,status,lease_token,lease_until,created_by) VALUES(?,'creating',?,?,?) ON CONFLICT(order_id) DO UPDATE SET lease_token=excluded.lease_token,lease_until=excluded.lease_until WHERE lease_until IS NULL OR lease_until<?").bind(id,token,new Date(Date.now()+300000).toISOString(),actor.email,now).run();if(!r.meta.changes)throw new SheetError("Another sync is using this order. Your entry is retained; retry shortly.",409,"SHEET_BUSY");return token;}
async function release(db:DB,id:string,lease:string,error?:string){await db.prepare("UPDATE seiko_order_sheets SET lease_token=NULL,lease_until=NULL,error=COALESCE(?,error) WHERE order_id=? AND lease_token=?").bind(error||null,id,lease).run();}
export async function orderRow(db:DB,id:string){const row=await db.prepare("SELECT document_json,version FROM erp_orders WHERE id=? AND business_id='seiko' AND json_extract(document_json,'$.deletedAt') IS NULL").bind(id).first<{document_json:string;version:number}>();if(!row)throw new SheetError("Order not found.",404);return {...row,order:normalizeProductMeasurements(JSON.parse(row.document_json) as SeikoOrder)};}
export async function exportOrderSheet(db:DB,actor:Actor,id:string){
 const lease=await claim(db,id,actor);try{

 const source=await orderRow(db,id);
 const built=sheetInitialRequests(source.order);
 if(JSON.stringify(built.requests).length>8_000_000)throw new SheetError("This order is too large for one Google Sheet export.");
 // Always create a snapshot. Never clear a previous file, including a legacy input sheet.
 const token=await accessToken(db);
 const file=await google(token,"https://www.googleapis.com/drive/v3/files?fields=id,webViewLink",{
  name:source.order.details.orderNo+" · "+source.order.details.clientName+" · Seiko v"+source.version,
  mimeType:"application/vnd.google-apps.spreadsheet",appProperties:{seikoExport:id,version:String(source.version)}
 });
 if(!file.id)throw new SheetError("Google did not confirm the new file.");
 const url=file.webViewLink||"https://docs.google.com/spreadsheets/d/"+file.id+"/edit";
 const base="https://sheets.googleapis.com/v4/spreadsheets/"+encodeURIComponent(file.id);
 const metadata=await google(token,base+"?fields=sheets.properties"),existing=metadata.sheets||[];

 const rows=Math.max(1000,source.order.records.length+100),columns=Math.max(26,orderSheetColumns(source.order).length);
 const peopleId=existing[0]?.properties.sheetId??0,usedIds=new Set(existing.map((x:{properties:{sheetId:number}})=>x.properties.sheetId));let summaryId=1;while(usedIds.has(summaryId))summaryId++;
 const remap=(value:unknown):unknown=>Array.isArray(value)?value.map(remap):value&&typeof value==='object'?Object.fromEntries(Object.entries(value as Record<string,unknown>).map(([key,v])=>[key,key==='sheetId'?(v===0?peopleId:v===1?summaryId:v):remap(v)])):value;
 const requests:unknown[]=[existing.length?{updateSheetProperties:{properties:{sheetId:peopleId,title:"People",gridProperties:{rowCount:rows,columnCount:columns}},fields:"title,gridProperties.rowCount,gridProperties.columnCount"}}:{addSheet:{properties:{sheetId:peopleId,title:"People",gridProperties:{rowCount:rows,columnCount:columns}}}},{addSheet:{properties:{sheetId:summaryId,title:"Order & Totals",gridProperties:{rowCount:1000,columnCount:26}}}},...built.requests.map(remap)];
 await google(token,`${base}:batchUpdate`,{requests});

 const now=new Date().toISOString();
 const written=await db.prepare("UPDATE seiko_order_sheets SET spreadsheet_id=?,spreadsheet_url=?,people_sheet_id=?,status='ready',synced_at=?,checked_at=?,error=NULL WHERE order_id=? AND lease_token=?").bind(file.id,url,peopleId,now,now,id,lease).run();
 if(!written.meta.changes)throw new SheetError("Export lock expired. Check Google Drive for the new copy.");
 return {url,version:source.version};
 }finally{await release(db,id,lease);}
}

export async function compareOrderSheet(db:DB,id:string){
 const {order}=await orderRow(db,id);
 const link=await orderSheetLink(db,id);
 const file=order.googleSheet?.id||link?.spreadsheet_id;
 if(!file)throw new SheetError("No existing Google Sheet to compare.");
 const token=await accessToken(db);
 const data=await google(token,"https://sheets.googleapis.com/v4/spreadsheets/"+encodeURIComponent(file)+"/values/People?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING");
 const table:unknown[][]=data.values||[],keys=table[0]?.map(String)||[];
 if(keys[0]!=="_record_id"||keys[1]!=="_person_id")throw new SheetError("Record identity columns are missing. Review the original Sheet manually.");
 const columns=orderSheetColumns(order),rows=orderSheetRows(order,columns);
 const saved=new Map(rows.map(row=>[String(row[0]),row]));
 const differences:string[]=[];
 const unknown=keys.filter((key,i)=>!columns.some(c=>c.id===key)||keys.indexOf(key)!==i);
 if(unknown.length||table.slice(3).some(row=>row.length>keys.length))differences.push("Unrecognized or repeated columns. Review the original Sheet manually.");
 for(const [i,row] of table.slice(3).entries()){
  if(!row.some(v=>String(v??"").trim()))continue;
  const key=String(row[0]??""),prior=saved.get(key);
  if(!prior){differences.push("Sheet row "+(i+4)+" only or duplicate ID");continue;}
  saved.delete(key);
  const fields=columns.flatMap((col,j)=>!col.derived&&String(prior[j]??"")!==String(row[keys.indexOf(col.id)]??"")?[col.groupLabel+" / "+col.label]:[]);
  if(fields.length)differences.push(prior[1]+" · Sheet row "+(i+4)+" · "+fields.join(", "));
 }
 for(const row of saved.values())differences.push(row[1]+" · Seiko only");
 return {differences,url:"https://docs.google.com/spreadsheets/d/"+encodeURIComponent(file)+"/edit"};
}
