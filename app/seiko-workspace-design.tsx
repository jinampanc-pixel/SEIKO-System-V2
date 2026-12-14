"use client";
import {useEffect,useRef} from "react";
import {CloseIcon} from "./ui-icons";
import {quantityForRecord, type SeikoOrder} from "./lib/order-domain";
import {useAccess} from "./access-control";
import {useOrderTrackingStatuses} from "./lib/order-tracking-client";
import {visibleOrderStatus} from "./lib/order-workflow";

export function WorkspaceIcon({kind}:{kind:string}) {
 const paths:Record<string,string>={Home:"m3 10 9-7 9 7v10h-6v-7H9v7H3Z",Orders:"M6 4h12v17H6ZM9 4V2h6v2M9 9h6M9 13h6M9 17h4",People:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.9",Production:"M3 21V10l6 4v-4l6 4V3h4l2 18ZM7 18h1m4 0h1m4 0h1",Billing:"M3 5h18v14H3ZM3 10h18M6 15h4",Labels:"M3 3h8l10 10-8 8L3 11ZM7 7h.01",Settings:"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2",Delivery:"M3 5h12v12H3ZM15 10h4l3 4v3h-7M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4M18 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4"};
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[kind]||paths.Orders}/></svg>;
}

export function OrderScreenSummary({orders,dueCount}:{orders:SeikoOrder[];dueCount?:number}){
 const {membership,can,session}=useAccess();
 const statuses=useOrderTrackingStatuses(session?.user.email||'','seiko',orders.map(order=>order.orderId));
 if(!membership?.modules.includes('orders')||!can('orders.view'))return null;
 const saved=orders.filter(order=>!order.archived);
 const today=new Date();today.setHours(0,0,0,0);const until=new Date(today);until.setDate(until.getDate()+7);
 const due=dueCount??saved.filter(order=>!['Completed','Cancelled'].includes(visibleOrderStatus(order.status,statuses.get(order.orderId)))&&order.details.deliveryDate&&new Date(order.details.deliveryDate+'T00:00:00')>=today&&new Date(order.details.deliveryDate+'T00:00:00')<=until).length;
 const people=saved.reduce((sum,order)=>sum+new Set(order.records.map(record=>record.personId||record.recordId)).size,0);
 return <section className="uniformsOrderSummary" aria-label="Order summary">{[{label:'Total Orders',value:saved.length,icon:'Orders'},{label:'Total People',value:people,icon:'People'},{label:'Due in 7 Days',value:due,icon:'Delivery'}].map(item=><article key={item.label}><span className="uniformsMetricIcon"><WorkspaceIcon kind={item.icon}/></span><div><span>{item.label}</span><strong>{item.value.toLocaleString('en-IN')}</strong></div></article>)}</section>;
}

export function SelectedOrderSummary({order,onOpen}:{order?:SeikoOrder;onOpen:()=>void}){
 const {membership,session,can}=useAccess();
 const statuses=useOrderTrackingStatuses(session?.user.email||'','seiko',order?[order.orderId]:[]);
 if(!order||!membership?.modules.includes('orders')||!can('orders.view'))return null;
 return <section className="uniformsSelectedOrder" aria-label="Selected order summary"><div><p className="uniformsPageEyebrow">SELECTED ORDER</p><h3>{order.details.orderNo}</h3><strong>{order.details.clientName}</strong><dl><div><dt>People</dt><dd>{new Set(order.records.map(record=>record.personId||record.recordId)).size}</dd></div><div><dt>Delivery</dt><dd>{order.details.deliveryDate?new Date(order.details.deliveryDate+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'Not scheduled'}</dd></div><div><dt>Status</dt><dd>{visibleOrderStatus(order.status,statuses.get(order.orderId))}</dd></div></dl><button type="button" className="secondary" onClick={onOpen}>Open Workspace</button></div><div><h3>Order Summary</h3><table><thead><tr><th>Garment</th><th>Quantity</th></tr></thead><tbody>{order.products.filter(product=>product.name.trim()).map(product=><tr key={product.id}><td>{product.name}</td><td>{(product.quantityMode==='order_total'?product.orderTotal:order.records.reduce((sum,record,index)=>sum+(record.held?0:quantityForRecord(product,record,index===0)),0)).toLocaleString('en-IN')}</td></tr>)}</tbody></table>{!order.products.some(product=>product.name.trim())&&<p>No garments added yet.</p>}</div></section>;
}

export function OrderSummaryDialog({order,onOpen,onClose}:{order?:SeikoOrder;onOpen:()=>void;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(!order)return;const previous=document.activeElement as HTMLElement|null;const node=dialog.current;node?.showModal();return()=>{node?.close();previous?.focus();};},[order]);
 if(!order)return null;
 return <dialog ref={dialog} className="uniformsSummaryDialog" aria-label="Order Summary" onCancel={event=>{event.preventDefault();onClose();}}><header><h2>Order Summary</h2><button type="button" className="uiIconButton uiCloseButton" aria-label="Close Order Summary" onClick={onClose}><CloseIcon/></button></header><SelectedOrderSummary order={order} onOpen={()=>{onClose();onOpen();}}/></dialog>;
}
