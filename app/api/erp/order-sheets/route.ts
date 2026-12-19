import { redactCommercialPrices } from "../../../lib/order-commerce";
import { env } from "cloudflare:workers";
import { authenticateActor, authorizePermission } from "../../../lib/server-erp-auth";
import {SheetError,sheetConnectionStatus,beginSheetConnection,orderSheetLink,exportOrderSheet,compareOrderSheet} from "../../../lib/server-order-sheets";
import {saveEntry,deletedSheetPeople} from "../../../lib/server-order-entries";
const fail=(message:string,status=400,code?:string)=>Response.json({ok:false,message,...(code?{code}:{})},{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request){
 if(request.headers.get("origin")&&request.headers.get("origin")!==new URL(request.url).origin)return fail("Invalid request origin.",403);
 const actor=await authenticateActor(request);if(!actor)return fail("Sign in required.",401);
 if(!await authorizePermission(actor,"seiko","orders.view"))return fail("Order access required.",403);
 const db=env.DB?.withSession("first-primary");if(!db)return fail("Shared storage is unavailable.",503);
 try{
 const text=await request.text();if(text.length>100000)return fail("Request too large.",413);const body=JSON.parse(text) as {operation?:string;orderId?:string;groupEdit?:import("../../../lib/order-sheet-model").SheetGroupEdit;edit?:import("../../../lib/order-sheet-model").SheetPersonEdit};
 const membership=await authorizePermission(actor,"seiko","settings.manage"),owner=membership?.role==="owner",canEdit=Boolean(await authorizePermission(actor,"seiko","orders.edit"));
 if(body.operation==="connect"){if(!owner)return fail("The owner must connect the Google account.",403);return Response.json({ok:true,authorizationUrl:await beginSheetConnection(db,actor,request)});}
 if(!["status","export","compare","sync","check","save-person","group-people","delete-person","restore-person"].includes(body.operation||""))return fail("Choose a sheet action.");
 if(typeof body.orderId!=="string"||!body.orderId||body.orderId.length>128)return fail("Choose an order.");
 const exists=await db.prepare("SELECT id FROM erp_orders WHERE id=? AND business_id='seiko' AND json_extract(document_json,'$.deletedAt') IS NULL").bind(body.orderId).first();if(!exists)return fail("Order not found.",404);
 const entry=["save-person","group-people","delete-person","restore-person"].includes(body.operation!);
 if((entry||body.operation==="export"||body.operation==="compare")&&!canEdit)return fail("Order edit access is required.",403);
 if(body.operation==="compare")return Response.json({ok:true,comparison:await compareOrderSheet(db,body.orderId)},{headers:{"Cache-Control":"no-store"}});
 if(body.operation==="export")await exportOrderSheet(db,actor,body.orderId);
 const savedPerson=entry?await saveEntry(db,actor,body.orderId,{operation:body.operation!,edit:body.edit,groupEdit:body.groupEdit}):null;
 const envelope=savedPerson?{order:await authorizePermission(actor,"seiko","financials.view")?savedPerson.order:redactCommercialPrices(savedPerson.order),version:savedPerson.version,updatedAt:savedPerson.order.updatedAt,updatedBy:actor.email}:undefined;
 const deletedPeople=canEdit?(await deletedSheetPeople(db,body.orderId)).map(p=>({recordId:p.recordId,name:p.name,deletedAt:p.deletedAt})):[];
 if(entry)return Response.json({ok:true,envelope,deletedPeople},{headers:{"Cache-Control":"no-store"}});
 const link=await orderSheetLink(db,body.orderId),connection=await sheetConnectionStatus(db);
 return Response.json({ok:true,deletedPeople,connection,canConnect:owner,canCreate:canEdit,link:link?{id:link.spreadsheet_id,url:link.spreadsheet_url,status:link.status,syncedAt:link.synced_at,error:link.error}:null},{headers:{"Cache-Control":"no-store"}});
 }catch(e){return fail(e instanceof SheetError?e.message:"Seiko could not confirm this request. Retry to check the latest saved order.",e instanceof SheetError?e.status:503,e instanceof SheetError?e.code:undefined);}
}
