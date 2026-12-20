import { env } from "cloudflare:workers";
import type { SeikoOrder } from "./order-domain";
import type { Actor } from "./server-erp-auth";
type DB=Pick<NonNullable<typeof env.DB>,"prepare"|"batch">;
import {SheetError,orderRow} from "./server-order-sheets";
import {applyEntryEdit,orderSheetColumns,orderSheetRows,prepareSheetGroupEdit,type SheetGroupEdit,type SheetPersonEdit} from "./order-sheet-model";
const personTrashCollection="order-person-trash-v1";
type DeletedPerson={person?:NonNullable<SeikoOrder["commerce"]>["people"][string];orderId:string;recordId:string;name:string;cells:Record<string,string|number>;enteredValues?:Record<string,Record<string,unknown>>;record:SeikoOrder["records"][number];deletedAt:string;deletedBy:string;restoredAt?:string};
export async function deletedSheetPeople(db:DB,id:string){
 const rows=await db.prepare("SELECT document_json FROM jinam_shared_records WHERE scope='seiko' AND collection=? AND json_extract(document_json,'$.orderId')=? AND json_extract(document_json,'$.restoredAt') IS NULL ORDER BY updated_at DESC").bind(personTrashCollection,id).all<{document_json:string}>();return rows.results.map(row=>JSON.parse(row.document_json) as DeletedPerson);
}
async function sheetPersonHasHistory(db:DB,order:SeikoOrder,recordId:string){const id=order.orderId,commerce=order.commerce,billingTable=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='seiko_billing_documents'").first();return Boolean(commerce?.deliveries.some(d=>d.recordId===recordId)||commerce?.issues.some(i=>i.recordId===recordId)||billingTable&&await db.prepare("SELECT id FROM seiko_billing_documents WHERE json_extract(data,'$.orderId')=? AND EXISTS(SELECT 1 FROM json_tree(data) j WHERE j.key='recordId' AND j.value=?) LIMIT 1").bind(id,recordId).first()||await db.prepare("SELECT id FROM jinam_shared_records WHERE scope='seiko' AND collection='production-handoffs-v1' AND json_extract(document_json,'$.status')!='Cancelled' AND EXISTS(SELECT 1 FROM json_each(document_json,'$.allocations') a WHERE json_extract(a.value,'$.orderId')=? AND EXISTS(SELECT 1 FROM json_tree(a.value) j WHERE j.key='recordId' AND j.value=?)) LIMIT 1").bind(id,recordId).first());}

type Mutation={operation:string;edit?:SheetPersonEdit;groupEdit?:SheetGroupEdit};
const ledgerVersion="COALESCE((SELECT version FROM jinam_shared_records WHERE scope='seiko' AND collection='production-handoffs-v1' AND id='ledger'),0)";

export async function saveEntry(db:DB,actor:Actor,id:string,mutation:Mutation){
 const {operation,edit,groupEdit}=mutation;
 const source=await orderRow(db,id),order=source.order;
 const now=new Date().toISOString();
 let next:SeikoOrder=order,trash:DeletedPerson|undefined,production:number|null=null;
 const commerce:NonNullable<SeikoOrder["commerce"]>=order.commerce||{people:{},rules:[],deliveries:[],issues:[]};
 if(operation==="group-people"){
  if(!groupEdit)throw new SheetError("Choose entries to group.");
  const people={...commerce.people};
  const table=[["_record_id","_batch"],[],[],...order.records.map(r=>[r.recordId,people[r.recordId]?.batch||""])];
  try{prepareSheetGroupEdit(order,table,groupEdit);}catch(e){throw new SheetError((e as Error).message);}
  for(const key of groupEdit.recordIds)people[key]={...people[key]||{state:"active",reason:""},batch:groupEdit.batch};
  next={...order,commerce:{...commerce,people}};
 }else{
  if(!edit||typeof edit.recordId!=="string"||!/^[a-zA-Z0-9:_-]{1,150}$/.test(edit.recordId)||edit.recordId in Object.prototype)throw new SheetError("Choose a valid entry.");
  const key=edit.recordId,record=order.records.find(r=>r.recordId===key);
  const archived=(await deletedSheetPeople(db,id)).find(p=>p.recordId===key);
  if(operation==="restore-person"){
   if(!archived&&record)return source;
   if(!archived||record||order.records.some(r=>r.personId===archived.record.personId))throw new SheetError("This entry cannot be restored over an existing identity.");
   const state=String(archived.cells._state||"active").toLowerCase();
   const person=archived.person||commerce.people[key]||{state:state==="hold"||state==="awaiting"||state==="cancelled"?state:"active",reason:["hold","cancelled"].includes(state)?"Restored from deleted entries":"",batch:String(archived.cells._batch||""),readySize:String(archived.cells._size||"")};
   next={...order,records:[...order.records,archived.record],commerce:{...commerce,people:{...commerce.people,[key]:person}}};
   trash={...archived,restoredAt:now};
  }else if(operation==="delete-person"){
   if(archived&&!record)return source;
   if(!record||!edit.expected)throw new SheetError("Refresh the order before deleting.");
   const columns=orderSheetColumns(order),row=orderSheetRows({...order,records:[record]},columns)[0];
   const cells=Object.fromEntries(columns.map((c,i)=>[c.id,row[i]??""]));
   if(columns.some(c=>!c.derived&&!["_record_id","_person_id"].includes(c.id)&&String(cells[c.id])!==String(edit.expected[c.id]??"")))throw new SheetError("This entry changed. Reopen it before deleting.");
   production=(await db.prepare("SELECT "+ledgerVersion+" AS version").first<{version:number}>())?.version??0;
   if(await sheetPersonHasHistory(db,order,key)||JSON.stringify(commerce.fulfilment||{}).includes(JSON.stringify(key)))throw new SheetError("This entry has production, delivery, issue or billing history. Keep it on hold instead.");
   const nameField=order.fields.find(f=>/name/i.test(f.name));
   trash={orderId:id,recordId:key,name:String(record.values["field:"+nameField?.id]||record.personId),cells,record,person:commerce.people[key],deletedAt:now,deletedBy:actor.email};
   const people={...commerce.people};delete people[key];
   next={...order,commerce:{...commerce,people},personSequence:Math.max(order.personSequence||0,Number(/^P-(\d+)$/i.exec(record.personId)?.[1])||0),records:order.records.filter(r=>r.recordId!==key)};
  }else{
   if(archived)throw new SheetError("This entry was deleted. Restore it before editing.");
   if(!edit.expected||!edit.changes||typeof edit.changes!=="object"||typeof edit.expected!=="object")throw new SheetError("Enter person details.");
   try{next=applyEntryEdit(order,edit);}catch(e){throw new SheetError((e as Error).message);}
   if(next===order)return source;
  }
 }
 const touched=new Set(operation==="group-people"?groupEdit?.recordIds:[edit?.recordId]);
 next={...next,records:next.records.map(record=>touched.has(record.recordId)?{...record,updatedAt:now}:record)};
 const revisions=order.revisions||[];
 const saved={...next,updatedAt:now,revisions:[...revisions,{revision:revisions.length+1,at:now,reason:"Garment entries: "+operation,recordCount:next.records.length}]};
 const write=db.prepare("UPDATE erp_orders SET document_json=?,version=version+1,updated_at=?,updated_by_user_id=?,updated_by_email=? WHERE id=? AND business_id='seiko' AND version=? AND document_json=? AND (? IS NULL OR "+ledgerVersion+"=?)")
  .bind(JSON.stringify(saved),now,actor.userId,actor.email,id,source.version,source.document_json,production,production);
 // D1 batches are transactional. Only archive/restore when the preceding version check won.
 const result=trash?(await db.batch([write,db.prepare("INSERT INTO jinam_shared_records(scope,collection,id,document_json,version,created_at,updated_at,updated_by_user_id,updated_by_email) SELECT 'seiko',?,?,?,1,?,?,?,? WHERE changes()=1 ON CONFLICT(scope,collection,id) DO UPDATE SET document_json=excluded.document_json,version=jinam_shared_records.version+1,updated_at=excluded.updated_at,updated_by_user_id=excluded.updated_by_user_id,updated_by_email=excluded.updated_by_email")
  .bind(personTrashCollection,id+":"+trash.recordId,JSON.stringify(trash),now,now,actor.userId,actor.email)]))[0]:await write.run();
 if(!result.meta.changes)throw new SheetError("Another update was saved first. Retry to merge with the latest order.",409,"ENTRY_CONFLICT");
 return {order:saved,version:source.version+1};
}
