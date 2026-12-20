"use client";
import { DismissibleMessage } from "./dismissible-message";

import { useAccess } from "./access-control";
import { openLabelCreation } from "./lib/label-creation";
import { ActionMenu } from "./action-menu";
import { OrderOverview } from "./order-overview";
import { requestAppNavigation } from "./app-navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { SeikoOrder } from "./lib/order-domain";
import { type OrderEnvelope, acceptSharedOrder } from "./lib/order-commands";
import "./order-sheet-workspace.css";
import { OrderGroupPicker } from "./order-group-picker";
import { OrderPersonEntry } from "./order-person-entry";
import { requestOrderSheet } from "./lib/order-sheet-client";
import type { SheetPersonEdit } from "./lib/order-sheet-model";
type Status={deletedPeople?:{recordId:string;name:string;deletedAt:string}[];connection:{configured:boolean;connected:boolean;accountEmail:string};canConnect:boolean;canCreate:boolean;link:null|{id:string;url:string;status:string;syncedAt:string|null;error:string|null}};
export function OrderSheetWorkspace({order,onChange,onBack,onSetup,renderOrderActions,renderManagement,renderSetup,setupOpen=false,orderBusy=false,initialManagement=false,onManagementClose,initialPersonId,onEntryOpened,group="all",onGroupChange=()=>{},backLabel="Back"}:{renderOrderActions?:(openAction:(kind:string,recordIds?:string[])=>void,tools:ReactNode)=>ReactNode;orderBusy?:boolean;setupOpen?:boolean;renderSetup?:()=>ReactNode;onManagementClose?:()=>void;initialManagement?:boolean|string;renderManagement?:(returnToPeople:(id?:string)=>void,action?:{kind:string;recordId:string;recordIds:string[];sequence:number},onTitleChange?:(title:string)=>void,onBusyChange?:(busy:boolean)=>void)=>ReactNode;group?:string;onGroupChange?:(group:string)=>void;backLabel?:string;initialPersonId?:string|null;onEntryOpened?:()=>void;order:SeikoOrder;onChange:(order:SeikoOrder)=>void;onBack:()=>void;onSetup:()=>void;onService:(group?:string)=>void}){
 const {can}=useAccess();
 const [editorWidth,setEditorWidth]=useState<number|null>(null);
 const [dialogTitle,setDialogTitle]=useState(""),[serviceBusy,setServiceBusy]=useState(false);
 const [managementAction,setManagementAction]=useState<{kind:string;recordId:string;recordIds:string[];sequence:number}|undefined>(typeof initialManagement==="string"&&initialManagement!=="exports"?{kind:initialManagement,recordId:"",recordIds:[],sequence:1}:undefined);
 const [managementOpen,setManagementOpen]=useState(Boolean(initialManagement)&&initialManagement!=="exports"),[managementPerson,setManagementPerson]=useState<string|null>(null);
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const editingSetup=useRef(setupOpen);useEffect(()=>{editingSetup.current=setupOpen;},[setupOpen]);

 const [state,setState]=useState<Status|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [deleted,setDeleted]=useState<NonNullable<Status["deletedPeople"]>>([]);
 const [saveError,setSaveError]=useState("");
 const [sheetBusy,setSheetBusy]=useState(false),[sheetMessage,setSheetMessage]=useState("");
 const [reconnect,setReconnect]=useState(false);
 const [comparison,setComparison]=useState<{differences:string[];url:string}|null>(null);
 const revision=useRef(0),latest=useRef(onChange);
 useEffect(()=>{latest.current=onChange;},[onChange]);
 const canEdit=can("orders.edit");
 // Optional export metadata must never hold up opening or saving entries.
 const sheetActionRequest=useCallback(async(operation:string)=>{
  const started=revision.current;
  if(operation!=="status"){setSheetBusy(true);setSheetMessage("");setComparison(null);}
  try{
   const result=await requestOrderSheet({operation,orderId:order.orderId});
   if(!alive.current)return;
   if(result.authorizationUrl){window.location.assign(result.authorizationUrl);return;}
   if(result.comparison){setComparison(result.comparison);return;}
   setState(result);
   if(started===revision.current)setDeleted(result.deletedPeople||[]);
   if(operation==="export")setSheetMessage("Google Sheet created from saved entries. Earlier copies are unchanged.");
  }catch(e){
   if(!alive.current)return;
   if((e as {code?:string}).code==="SHEET_REAUTH_REQUIRED")setReconnect(true);
   setSheetMessage(operation==="status"?"Optional export and deleted-entry details could not load. Entry saving is still available.":(e as Error).message);
  }finally{if(alive.current&&operation!=="status")setSheetBusy(false);}
 },[order.orderId]);
 useEffect(()=>{void sheetActionRequest("status");},[sheetActionRequest]);
 const action=useCallback(async(operation:string,edit:SheetPersonEdit)=>{
  revision.current++;
  setBusy(true);setError("");setSaveError("");
  try{
   const result=await requestOrderSheet({operation,orderId:order.orderId,edit});
   const envelope:OrderEnvelope|undefined=result.envelope;
   if(!envelope||envelope.order?.orderId!==order.orderId)throw Error("Seiko did not confirm this entry. Retry the save.");
   acceptSharedOrder("seiko",envelope);
   if(alive.current){
    setDeleted(result.deletedPeople||[]);
    if(!editingSetup.current)latest.current(envelope.order);
   }
   return true;
  }catch(e){if(alive.current)(operation==="save-person"?setSaveError:setError)((e as Error).message);return false;}
  finally{if(alive.current)setBusy(false);}
 },[order.orderId]);

 const closeManagement=()=>{setDialogTitle("");onManagementClose?.();setManagementOpen(false);};
 useEffect(()=>{if(!managementOpen)return;const escape=(event:KeyboardEvent)=>{if(event.key!=="Escape"||event.defaultPrevented||orderBusy||serviceBusy||document.querySelector('.orderActionDialog [role="dialog"]'))return;event.preventDefault();requestAppNavigation(()=>{onManagementClose?.();setManagementOpen(false);setDialogTitle("");});};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape);},[managementOpen,onManagementClose,orderBusy,serviceBusy]);
 const activeLink=state?.link||(order.googleSheet?{id:order.googleSheet.id,url:order.googleSheet.url,status:"saved",syncedAt:null,error:null}:null);

 const sheetAction=<>
  {activeLink?.url&&<a className="secondary orderSheetOpenLink" href={activeLink.url} target="_blank" rel="noopener noreferrer">Open Google Sheet</a>}
  {state?.connection.connected&&!reconnect&&canEdit&&<>
   {activeLink?.url&&<button type="button" disabled={sheetBusy} onClick={()=>void sheetActionRequest("compare")}>Compare {order.googleSheet?"Original ":""}Google Sheet</button>}
   <button type="button" disabled={sheetBusy||busy} onClick={()=>void sheetActionRequest("export")}>{activeLink?.url?"Update Google Sheet (New Copy)":"Generate Google Sheet"}</button>
  </>}
  {state?.canConnect&&state.connection.configured&&(!state.connection.connected||reconnect)&&<button type="button" disabled={sheetBusy} onClick={()=>void sheetActionRequest("connect")}>{reconnect?"Reconnect":"Connect"} Google Sheets</button>}
  {state&&(!state.connection.configured||(!state.canConnect&&!state.connection.connected))&&<small>Owner setup required for Google Sheet exports</small>}
  {!state&&<button type="button" onClick={()=>void sheetActionRequest("status")}>Load Google Sheet Options</button>}
 </>;

 const openAction=(kind:string,recordIds:string[]=[])=>requestAppNavigation(()=>{if(setupOpen)onManagementClose?.();if(kind==="labels"){openLabelCreation({businessId:"seiko",orderId:order.orderId,purpose:"packing",recordIds:recordIds.length?recordIds:undefined});return;}setDialogTitle("");setManagementAction({kind,recordId:recordIds[0]||"",recordIds,sequence:Date.now()});setManagementOpen(true);});
 useEffect(()=>{
   if(initialManagement!=="exports")return;
   const frame=requestAnimationFrame(()=>{
     const menu=document.querySelector<HTMLDetailsElement>(".orderOverviewActions .orderCenterActionMenu");
     if(!menu)return;
     if(!menu.open)menu.querySelector<HTMLElement>(":scope>summary")?.click();
     const exportsMenu=menu.querySelector<HTMLDetailsElement>(".orderExports");
     if(exportsMenu){exportsMenu.open=true;exportsMenu.querySelector("summary")?.focus();}
   });
   return ()=>cancelAnimationFrame(frame);
 },[initialManagement]);
 const tools=!setupOpen&&<><button type="button" disabled={busy||!canEdit} onClick={()=>requestAppNavigation(onSetup)}>Edit Order</button>{sheetAction}</>;
 return <><section className="page panel orderDetailPage" style={{maxWidth:editorWidth?editorWidth+34:undefined}} aria-label="Order Workspace"><OrderOverview order={order} onBack={onBack} backLabel={backLabel} actions={<>{renderOrderActions?renderOrderActions(openAction,!setupOpen&&sheetAction):<ActionMenu label="Order Actions">{tools}<button type="button" onClick={()=>openAction('deliveries')}>Deliveries & Returns</button><button type="button" onClick={()=>openAction('queries')}>Cases</button><button type="button" onClick={()=>openAction('billing')}>Pricing & Billing</button></ActionMenu>}</>}/>{setupOpen&&renderSetup&&<section className="orderInlineDetails" aria-label="Edit Order">{renderSetup()}</section>}
 {!setupOpen&&<div className="orderWorkspaceRecords">

 {error&&<DismissibleMessage role="alert" className="billingError">{error}</DismissibleMessage>}
 {sheetBusy&&<p role="status">Preparing Google Sheet…</p>}
 {sheetMessage&&<DismissibleMessage role="status">{sheetMessage}</DismissibleMessage>}
 {order.googleSheet&&!comparison&&<details className="legacySheetReview"><summary>Existing Google Sheet · Review external changes</summary><p>Seiko saves entries directly. Changes made in Google Sheets are not imported. Compare the original sheet before using older entries for billing or production.</p><a href={order.googleSheet.url} target="_blank" rel="noopener noreferrer">Open Original Sheet</a> {canEdit&&<button type="button" className="secondary" disabled={sheetBusy} onClick={()=>void sheetActionRequest("compare")}>Compare Entries</button>}</details>}
 {comparison&&<section className="legacySheetReview"><strong>{comparison.differences.length?comparison.differences.length+" entry differences":"Entries match"}</strong><p>No records were changed. Review the listed rows and apply any corrections in Seiko.</p><a href={comparison.url} target="_blank" rel="noopener noreferrer">Open Compared Sheet</a><ul>{comparison.differences.map((text,i)=><li key={i}>{text}</li>)}</ul><button type="button" className="secondary" onClick={()=>setComparison(null)}>Close Comparison</button></section>}

 <OrderPersonEntry saveError={saveError} onEditorWidthChange={setEditorWidth} headerTools={(label,count)=><details className="entryGroupsDisclosure documentMore"><summary title={label} aria-label={`Entry Groups: ${label}, ${count} ${count===1?"group":"groups"} total`}><span className="entryGroupContext"><strong>{label}</strong><small>{count} {count===1?"group":"groups"} total</small></span></summary><OrderGroupPicker order={order} value={group} onChange={value=>requestAppNavigation(()=>{closeManagement();setManagementAction(undefined);onGroupChange(value);})} disabled={busy||setupOpen} allowNew/></details>} key={group} group={group} initialPersonId={managementPerson||initialPersonId} onEntryOpened={()=>{setManagementPerson(null);onEntryOpened?.();}} order={order} onPersonAction={openAction} busy={busy||setupOpen} canEdit={canEdit&&!setupOpen} onSave={edit=>action("save-person",edit)} onDelete={edit=>action("delete-person",edit)}/>{deleted.length>0&&<details className="orderDeletedEntries"><summary>Deleted Entries ({deleted.length})</summary>{deleted.map(person=><p key={person.recordId}>{person.name} <button type="button" className="secondary" disabled={busy} onClick={()=>void action("restore-person",{recordId:person.recordId,isNew:false,changes:{},expected:{}})}>Restore Entry</button></p>)}</details>}
 </div>}{managementOpen&&renderManagement&&<div className="phase2Scrim orderActionScrim"><section className="phase2Editor orderActionDialog" aria-busy={orderBusy||serviceBusy} role="dialog" aria-modal="true" aria-label={dialogTitle||(managementAction?.kind==="deliveries"?"Prepare Delivery":managementAction?.kind==="returns"?"Record Return":managementAction?.kind==="billing"?"Order Billing":managementAction?.kind==="people"?"Eligibility":managementAction?.kind==="delivery-history"?"Delivery History":managementAction?.kind==="movements"?"Record Movement":"Cases")} tabIndex={-1}><header className="orderActionDialogHead"><h2>{dialogTitle||(managementAction?.kind==="deliveries"?"Prepare Delivery":managementAction?.kind==="returns"?"Record Return":managementAction?.kind==="billing"?"Order Billing":managementAction?.kind==="people"?"Eligibility":managementAction?.kind==="delivery-history"?"Delivery History":"Cases")}</h2><button type="button" className="secondary" disabled={orderBusy||serviceBusy} onClick={()=>requestAppNavigation(closeManagement)}>Close</button></header>{renderManagement(id=>{requestAppNavigation(()=>{setManagementPerson(id||"new");closeManagement();requestAnimationFrame(()=>document.querySelector(".orderPeopleEntry")?.scrollIntoView({block:"start"}));});},managementAction,setDialogTitle,setServiceBusy)}</section></div>}</section></>;
}
