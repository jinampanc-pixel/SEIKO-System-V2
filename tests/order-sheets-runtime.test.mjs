import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {DatabaseSync} from 'node:sqlite';

function runtime(){
 const sqlite=new DatabaseSync(':memory:');for(const f of fs.readdirSync('migrations').sort())sqlite.exec(fs.readFileSync('migrations/'+f,'utf8'));
 const order={orderId:'google-order',status:'Active',archived:false,updatedAt:'original',revisions:[],details:{orderNo:'GS-001',clientName:'Sample school'},fields:[{id:'name',name:'Name',type:'text',required:true,options:[]}],products:[{id:'shirt',name:'Shirt',quantityMode:'same_for_all',defaultQuantity:2,specifications:[]}],measurements:[],records:[{recordId:'original-person',personId:'P-0001',values:{'field:name':'Original student'}}]};
 sqlite.prepare("INSERT INTO erp_orders(id,business_id,order_no,status,document_json,created_at,created_by_user_id,created_by_email,updated_at,updated_by_user_id,updated_by_email) VALUES(?,'seiko',?,'Active',?,'now','owner','owner@example.invalid','now','owner','owner@example.invalid')").run(order.orderId,order.details.orderNo,JSON.stringify(order));
 let race;const db={withSession(){return this;},prepare(sql){const q=sqlite.prepare(sql);let args=[];return {bind(...a){args=a;return this;},async first(){return q.get(...args)||null;},async all(){return {results:q.all(...args)};},async run(){if(race&&sql.startsWith('UPDATE erp_orders')){const action=race;race=null;action();}return {meta:{changes:q.run(...args).changes}};}};},async batch(rows){sqlite.exec('BEGIN');try{const result=[];for(const row of rows)result.push(await row.run());sqlite.exec('COMMIT');return result;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 const actor={userId:'owner',email:'owner@example.invalid',displayName:'Owner',source:'erp-session'};
 const calls=[],sheets=new Map();let created=0,failRead=false,tokenFailure;const reply=o=>Response.json(o);
 const request=async(url,opts={})=>{calls.push({url,body:opts.body});if(url==='https://oauth2.googleapis.com/token')return tokenFailure ? Response.json({error:tokenFailure.code},{status:tokenFailure.status}) : reply({access_token:'test-access',refresh_token:'test-refresh-private',scope:'https://www.googleapis.com/auth/drive.file openid email'});if(url==='https://openidconnect.googleapis.com/v1/userinfo')return reply({sub:'google-owner',email:'owner@example.invalid'});
 if(url.startsWith('https://www.googleapis.com/drive/v3/files?q='))return reply({files:created?[{id:'test-sheet',webViewLink:'https://docs.google.com/spreadsheets/d/test-sheet/edit'}]:[]});
 if(url.startsWith('https://www.googleapis.com/drive/v3/files?fields=')){created++;sheets.set(17,{sheetId:17,title:'Sheet1',gridProperties:{rowCount:1000,columnCount:26},values:[]});return reply({id:'test-sheet',webViewLink:'https://docs.google.com/spreadsheets/d/test-sheet/edit'});}
 if(url.includes(':batchUpdate')){const body=JSON.parse(opts.body);for(const r of body.requests){if(r.deleteDimension){const d=r.deleteDimension.range;sheets.get(d.sheetId).values.splice(d.startIndex,d.endIndex-d.startIndex);}if(r.moveDimension){const m=r.moveDimension,s=sheets.get(m.source.sheetId);for(const row of s.values){while(row.length<m.source.endIndex)row.push("");const values=row.splice(m.source.startIndex,m.source.endIndex-m.source.startIndex);row.splice(m.destinationIndex,0,...values);}}if(r.appendCells){const a=r.appendCells,s=sheets.get(a.sheetId);for(const row of a.rows)s.values.push(row.values.map(c=>c.userEnteredValue?.stringValue??c.userEnteredValue?.numberValue??""));}if(r.addSheet)sheets.set(r.addSheet.properties.sheetId,{...r.addSheet.properties,values:[]});if(r.updateSheetProperties){const s=sheets.get(r.updateSheetProperties.properties.sheetId);Object.assign(s,r.updateSheetProperties.properties);}if(r.updateCells){const c=r.updateCells,s=sheets.get(c.start.sheetId);assert.ok(s,`sheet ${c.start.sheetId} exists`);for(let i=0;i<c.rows.length;i++){const row=s.values[c.start.rowIndex+i]||=[];for(let n=0;n<(c.rows[i].values||[]).length;n++){const v=c.rows[i].values[n].userEnteredValue;row[c.start.columnIndex+n]=v?.stringValue??v?.numberValue??v?.formulaValue??'';}}}}return reply({});}
 if(url.includes('/values/')){if(failRead)return new Response('',{status:503});const s=[...sheets.values()].find(s=>s.title==='People');assert.ok(s);return reply({values:url.includes('People!1:3')?s.values.slice(0,3):s.values});}
 if(url.includes('includeGridData=true')){const parsed=new URL(url),range=parsed.searchParams.get('ranges'),index=Number(range.match(/!(\d+):/)[1])-1,row=[...sheets.values()].find(s=>s.title==='People').values[index]||[];return reply({sheets:[{data:[{rowData:[{values:row.map(value=>({userEnteredValue:typeof value==='number'?{numberValue:value}:{stringValue:String(value)}}))}]}]}]});}
 if(url.includes('?fields=sheets.properties'))return reply({sheets:[...sheets.values()].map(s=>({properties:Object.fromEntries(Object.entries(s).filter(([key])=>key!=="values"))}))});
 throw Error('Unexpected Google endpoint '+url);};
 const cache={};function load(file){file=path.posix.normalize(file);if(cache[file])return cache[file];const exports={};cache[file]=exports;vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:n=>n==='cloudflare:workers'?{env:{DB:db}}:n.endsWith('server-erp-auth')?{authenticateActor:async()=>actor,authorizePermission:async()=>({role:'owner'})}:load(path.posix.join(path.posix.dirname(file),n+'.ts')),crypto,fetch:request,Buffer,Request,Response,URL,URLSearchParams,AbortSignal,Date,Map,Set,WeakMap,TextEncoder,TextDecoder,Uint8Array,process:{env:{GOOGLE_SHEETS_CLIENT_ID:'test-client',GOOGLE_SHEETS_CLIENT_SECRET:'test-client-secret',JINAM_CONNECTOR_ENCRYPTION_KEY:'test-encryption-key-at-least-thirty-two-characters'}}});return exports;}
 const service=load('app/lib/server-order-sheets.ts'),api=load('app/api/erp/order-sheets/route.ts');
 const connect=async()=>{const url=new URL(await service.beginSheetConnection(db,actor,new Request('https://example.invalid/api/erp/order-sheets')));await service.finishSheetConnection(db,actor,new Request('https://example.invalid/api/erp/order-sheets/callback?state='+url.searchParams.get('state')+'&code=test-code'));return url;};
 const post=async body=>{const r=await api.POST(new Request('https://example.invalid/api/erp/order-sheets',{method:'POST',body:JSON.stringify({orderId:order.orderId,...body})}));return {status:r.status,...await r.json()};};
 return {sqlite,db,actor,order,service,calls,connect,post,sheets,people:()=>[...sheets.values()].find(s=>s.title==='People'),saved:()=>JSON.parse(sqlite.prepare('SELECT document_json FROM erp_orders').get().document_json),created:()=>created,fail:v=>failRead=v,failToken:v=>tokenFailure=v,setRace:fn=>race=fn};
}
test('OAuth binds one-use state to its owner and stores only encrypted refresh credentials',async()=>{const r=runtime();try{const url=await r.connect();assert.ok(url.searchParams.get('scope').includes('drive.file'));assert.equal(url.searchParams.get('code_challenge_method'),'S256');const stored=r.sqlite.prepare('SELECT * FROM seiko_google_connections').get();assert.ok(!JSON.stringify(stored).includes('test-refresh-private'));assert.equal(stored.account_email,'owner@example.invalid');await assert.rejects(()=>r.service.finishSheetConnection(r.db,r.actor,new Request('https://example.invalid/api/erp/order-sheets/callback?state='+url.searchParams.get('state')+'&code=again')),/expired/);}finally{r.sqlite.close();}});
const add={operation:'save-person',edit:{recordId:'new',isNew:true,changes:{'field:name':'New',_state:'Active','product:shirt:assigned_qty':2},expected:{}}};
test('entries save without Google and safely replay a lost acknowledgement',async()=>{
 const r=runtime();try{
 const a=await r.post(add);assert.equal(a.status,200,JSON.stringify(a));assert.equal(a.envelope.order.records[1].personId,'P-002');
 assert.equal((await r.post(add)).envelope.version,a.envelope.version);
 assert.equal(r.saved().records.length,2);assert.deepEqual(r.saved().records[0],r.order.records[0]);
 const change={operation:'save-person',edit:{recordId:'new',isNew:false,changes:{'field:name':'Changed'},expected:{'field:name':'New'}}};
 assert.equal((await r.post(change)).status,200);
 assert.equal((await r.post(add)).status,409);
 assert.equal((await r.post({...change,edit:{...change.edit,changes:{'field:name':'Stale'}}})).status,409);
 assert.equal(r.saved().records[1].values['field:name'],'Changed');assert.equal(r.calls.length,0);
 }finally{r.sqlite.close();}
});
test('concurrent changes reject stale writes and retry against latest order',async()=>{
 const r=runtime();try{
 r.setRace(()=>r.sqlite.exec('UPDATE erp_orders SET version=version+1'));
 assert.equal((await r.post(add)).code,'ENTRY_CONFLICT');assert.deepEqual(r.saved(),r.order);
 assert.equal((await r.post(add)).status,200);
 }finally{r.sqlite.close();}
});
test('delete and restore retain original identity without recycling numbers',async()=>{
 const r=runtime();try{
 await r.post(add);
 const remove={operation:'delete-person',edit:{...add.edit,isNew:false,expected:add.edit.changes}};
 const d=await r.post(remove);assert.equal(d.status,200,JSON.stringify(d));assert.equal(d.deletedPeople.length,1);
 assert.equal((await r.post(add)).status,409);
 await r.post({...add,edit:{...add.edit,recordId:'other'}});
 assert.equal(r.saved().records[1].personId,'P-003');
 assert.equal((await r.post({...remove,operation:'restore-person'})).status,200);
 assert.equal(r.saved().records[2].personId,'P-002');assert.equal(r.calls.length,0);
 }finally{r.sqlite.close();}
});
test('export is explicit and comparison never imports external edits',async()=>{
 const r=runtime();try{
 await r.connect();const before=r.calls.length;
 await r.post({operation:'status'});await r.post(add);assert.equal(r.calls.length,before);
 const original=r.saved(),result=await r.post({operation:'export'});assert.equal(result.status,200,JSON.stringify(result));
 const rows=r.people().values;assert.equal(rows[4][rows[0].indexOf('field:name')],'New');
 rows[4][rows[0].indexOf('field:name')]='External';
 const diff=await r.post({operation:'compare'});assert.ok(diff.comparison.differences.length);
 r.fail(true);assert.notEqual((await r.post({operation:'compare'})).status,200);
 assert.deepEqual(r.saved(),original);
 assert.equal((await r.post({...add,edit:{...add.edit,recordId:'offline'}})).status,200);
 }finally{r.sqlite.close();}
});

test('group, hold and restore preserve entry metadata and protect downstream history',async()=>{
 const r=runtime();try{
 await r.post(add);
 const group={operation:'group-people',groupEdit:{recordIds:['new'],expected:{new:''},batch:'Second'}};
 assert.equal((await r.post(group)).status,200);
 const hold={operation:'save-person',edit:{recordId:'new',isNew:false,changes:{_state:'Hold'},expected:{_state:'Active'}}};
 assert.equal((await r.post(hold)).status,200);
 const saved=r.saved(),person=saved.commerce.people.new;
 assert.equal(person.batch,'Second');assert.ok(person.reason);assert.ok(saved.records[1].held);
 const remove={operation:'delete-person',edit:{...hold.edit,expected:{...add.edit.changes,_state:'Hold',_batch:'Second'}}};
 const history={...saved,commerce:{...saved.commerce,deliveries:[{recordId:'new'}]}};
 const set=o=>r.sqlite.prepare('UPDATE erp_orders SET document_json=?').run(JSON.stringify(o));
 set(history);assert.match((await r.post(remove)).message,/history/);assert.deepEqual(r.saved(),history);
 set(saved);assert.equal((await r.post(remove)).status,200);assert.equal(r.saved().commerce.people.new,undefined);
 assert.equal((await r.post({...remove,operation:'restore-person'})).status,200);assert.deepEqual(r.saved().commerce.people.new,person);
 }finally{r.sqlite.close();}
});

test('unnamed shared measurements are saved and cleared on all compatibility keys',async()=>{
 const r=runtime();try{
 r.order.measurements=[{id:'length',name:'Length',shared:true,type:'number',requiredMode:'Always',appliesTo:['shirt']}];
 r.sqlite.prepare('UPDATE erp_orders SET document_json=?').run(JSON.stringify(r.order));
 const key='measurement:length:shared',alias='measurement:length:product:shirt';
 const saved=await r.post({...add,edit:{...add.edit,changes:{[key]:'24'}}});
 assert.equal(saved.status,200,JSON.stringify(saved));assert.equal(r.saved().records[1].values[alias],24);
 const cleared=await r.post({...add,edit:{...add.edit,isNew:false,changes:{[key]:''},expected:{[key]:24}}});
 assert.equal(cleared.status,200);assert.equal(r.saved().records[1].values[alias],'');
 }finally{r.sqlite.close();}
});
