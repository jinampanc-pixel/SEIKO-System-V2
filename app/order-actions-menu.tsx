"use client";
import "./order-menu-rows.css";
import { MoreIcon, ChevronDownIcon } from "./ui-icons";
import { useId, useRef, type ReactNode } from "react";
import { useAccess } from "./access-control";
import type { SeikoOrder } from "./lib/order-domain";
import type { OrderFinancialAction } from "./lib/order-commands";
export function OrderActionsMenu({onDuplicate,workspaceTools,order,busy=false,onWorkspace,onFinancial,onHandover,onProduction,onSetup,onLabels,onArchive,onDelete,onCancel,onOperation,hideWorkspace=false}:{onDuplicate?:()=>void;workspaceTools?:ReactNode;onOperation?:(kind:string)=>void;onCancel?:()=>void;hideWorkspace?:boolean;order:SeikoOrder;busy?:boolean;onWorkspace:()=>void;onFinancial:(action:OrderFinancialAction)=>void;onHandover:()=>void;onProduction?:()=>void;onSetup:()=>void;onLabels:()=>void;onArchive:()=>void;onDelete:()=>void}){const sections=useId();const {membership,can}=useAccess();const leaveTimer=useRef<number|undefined>(undefined);const cancelLeave=()=>{window.clearTimeout(leaveTimer.current);leaveTimer.current=undefined;};
 const locked=busy||order.archived||order.status==="Cancelled";
 const section=(label:string,children:ReactNode,extra="")=><details name={sections} className={"orderMenuSection "+extra}><summary>{label}<ChevronDownIcon/></summary>{children}</details>;
 const action=(label:string,run:()=>void,disabled=busy)=><button type="button" disabled={disabled} onClick={run}>{label}</button>;
 const finance=(label:string,kind:OrderFinancialAction,disabled=busy)=>action(label,()=>onFinancial(kind),disabled);
 const status=()=>{
   const control=Array.from(document.querySelectorAll<HTMLSelectElement>(".orderOperationalFields select")).find(el=>el.closest<HTMLElement>(".orderOperationalFields")?.dataset.order===order.orderId&&el.offsetWidth);
   if(control){control.focus();try{control.showPicker?.();}catch{/* Keyboard focus is sufficient when the native picker is unavailable. */}}
 };
 return (<details className="seikoRowActionMenu orderCenterActionMenu" onPointerEnter={cancelLeave} onPointerLeave={event=>{
        if(event.pointerType==="touch")return;
        const menu=event.currentTarget;
        if(event.relatedTarget instanceof Node&&menu.contains(event.relatedTarget))return;
        cancelLeave();leaveTimer.current=window.setTimeout(()=>{if(menu.isConnected&&!menu.matches(":hover"))menu.open=false;},150);
      }} onToggle={event => {
        const menu = event.currentTarget; if(event.target!==menu)return;cancelLeave(); if(!menu.open){menu.querySelectorAll<HTMLDetailsElement>(".orderMenuSection[open]").forEach(section=>{section.open=false;});return;}
        document.querySelectorAll<HTMLDetailsElement>(".seikoRowActionMenu[open]").forEach(other => { if (other !== menu) other.open = false; });
        // FloatingMenus owns viewport placement; a second writer would remove its !important offsets.

      }}><summary aria-label={`Actions for ${order.details.orderNo}`}><MoreIcon/></summary><div className="seikoRowActionPanel" onClickCapture={event => { if ((event.target as Element).closest("button")) event.currentTarget.closest("details.orderCenterActionMenu")!.removeAttribute("open"); }} style={{ position: "fixed", right: "auto", zIndex: 12000, boxSizing: "border-box", maxHeight: "calc(100dvh - 16px)", overflowY: "auto" }}>
        <div className="orderMenuContext"><b>{order.details.orderNo}</b><span>{order.details.clientName}</span></div>
        {!hideWorkspace&&action("Open Order",onWorkspace)}
        {onOperation&&section("Order Actions",<>
          {action("Prepare Delivery",()=>onOperation("deliveries"),locked)}
          {action("Record Return",()=>onOperation("returns"),locked)}
          {action("Delivery History",()=>onOperation("delivery-history"))}
          {action("Alterations & Issues",()=>onOperation("queries"))}
          {action("Review Eligibility",()=>onOperation("people"))}
          {action("Record Movement",()=>onOperation("movements"),locked)}
        </>)}
        {action("Distribution List",onHandover)}
        {can("labels.create")&&action("Create Labels",onLabels,locked)}
        {onProduction&&can("production.view")&&action("Send to Production",onProduction,locked)}
        {can("billing.view")&&<>
          {can("financials.view")&&<button type="button" className="orderPaymentAction" disabled={busy||order.archived} onClick={()=>onFinancial("payment")}>Record Payment</button>}
          {section("Billing & Documents",<>
            {onOperation&&can("financials.view")&&action("Billing Overview",()=>onOperation("billing"))}
            {can("billing.quotations.manage")&&finance("Create Quotation","quotation",locked)}
            {can("billing.delivery_challans.manage")&&finance("Create Delivery Challan","challan",locked)}
            {can("billing.invoices.manage")&&finance("Create Invoice","invoice",locked)}
            {can("financials.view")&&finance("Payments & Receipts","payments")}
            {finance("View & Amend Documents","documents")}
          </>)}
        </>}
        {workspaceTools?section("Exports & Reports",workspaceTools,"orderExports"):!hideWorkspace&&onOperation&&section("Exports & Reports",action("Google Sheet Options",()=>onOperation("exports")))}
        {section("Manage Order",<>
          {can("orders.edit")&&action("Edit Order",onSetup,busy||order.archived||workspaceTools===false)}
          {onDuplicate&&can("orders.create")&&action("Duplicate Order",onDuplicate)}
          {can("orders.edit")&&action("Change Status",status,locked)}
          {onCancel&&can("orders.edit")&&action(order.status==="Cancelled"?"Reopen Order":"Cancel Order",onCancel,busy||order.archived)}
          {can("orders.edit")&&action(order.archived?"Restore Order":"Archive Order",onArchive)}
          {membership?.role==="owner"&&<button type="button" disabled={busy} className="dangerText" onClick={onDelete}>Delete Order</button>}
        </>,"orderMenuMaintenance")}
      </div></details>);}
