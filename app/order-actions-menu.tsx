"use client";
import { MoreIcon, ChevronDownIcon } from "./ui-icons";
import { useRef, type ReactNode } from "react";
import { useAccess } from "./access-control";
import type { SeikoOrder } from "./lib/order-domain";
import type { OrderFinancialAction } from "./lib/order-commands";
export function OrderActionsMenu({workspaceTools,order,busy=false,onWorkspace,onFinancial,onHandover,onManagement,onProduction,onSetup,onLabels,onArchive,onDelete,onCancel,onOperation,hideWorkspace=false}:{workspaceTools?:ReactNode;onOperation?:(kind:string)=>void;onCancel?:()=>void;hideWorkspace?:boolean;order:SeikoOrder;busy?:boolean;onWorkspace:()=>void;onFinancial:(action:OrderFinancialAction)=>void;onHandover:()=>void;onManagement?:()=>void;onProduction?:()=>void;onSetup:()=>void;onLabels:()=>void;onArchive:()=>void;onDelete:()=>void}){const {membership,can}=useAccess();const leaveTimer=useRef<number|undefined>(undefined);const cancelLeave=()=>{window.clearTimeout(leaveTimer.current);leaveTimer.current=undefined;};return (<details className="seikoRowActionMenu orderCenterActionMenu" onPointerEnter={cancelLeave} onPointerLeave={event=>{
        if(event.pointerType==="touch")return;
        const menu=event.currentTarget;
        if(event.relatedTarget instanceof Node&&menu.contains(event.relatedTarget))return;
        cancelLeave();leaveTimer.current=window.setTimeout(()=>{if(menu.isConnected&&!menu.matches(":hover"))menu.open=false;},150);
      }} onToggle={event => {
        const menu = event.currentTarget; if(event.target!==menu)return;cancelLeave(); if(!menu.open){menu.querySelectorAll<HTMLDetailsElement>(".orderMenuSection[open]").forEach(section=>{section.open=false;});return;}
        document.querySelectorAll<HTMLDetailsElement>(".seikoRowActionMenu[open]").forEach(other => { if (other !== menu) other.open = false; });
        // FloatingMenus owns viewport placement; a second writer would remove its !important offsets.

      }}><summary aria-label={`Actions for ${order.details.orderNo}`}><MoreIcon/></summary><div className="seikoRowActionPanel" onClickCapture={event => { if ((event.target as Element).closest("button")) event.currentTarget.closest("details.orderCenterActionMenu")!.removeAttribute("open"); }} style={{ position: "fixed", right: "auto", zIndex: 12000, boxSizing: "border-box", maxHeight: "calc(100dvh - 16px)", overflowY: "auto" }}>
        <div className="orderMenuContext"><b>{order.details.orderNo}</b><span>{order.details.clientName}</span></div>{workspaceTools}{!hideWorkspace&&<button disabled={busy} onClick={() => onWorkspace()}>Open Workspace</button>}
        <button onClick={() => onFinancial("payment")}>Record Payment</button>
        <details className="orderMenuSection"><summary>Billing & Documents<ChevronDownIcon/></summary><button type="button" onClick={()=>onFinancial("documents")}>View / Amend Documents</button><button onClick={() => onFinancial("payments")}>Payments & Receipts</button>
        <button onClick={() => onFinancial("invoice")}>Create Invoice</button>
        <button onClick={() => onHandover()}>Student Handover List / PDF</button><button onClick={() => onFinancial("challan")}>Create Delivery Challan</button>
        <button onClick={() => onFinancial("quotation")}>Create Quotation</button>
        </details>{onOperation?<details className="orderMenuSection"><summary>Order Actions<ChevronDownIcon/></summary><button type="button" onClick={()=>onOperation("queries")}>Cases</button><button type="button" onClick={()=>onOperation("deliveries")}>Prepare Delivery</button><button type="button" onClick={()=>onOperation("returns")}>Record Return</button><button type="button" onClick={()=>onOperation("delivery-history")}>Delivery History</button><button type="button" onClick={()=>onOperation("movements")}>Record Movement</button><button type="button" onClick={()=>onOperation("people")}>Review Eligibility</button><button type="button" onClick={()=>onOperation("billing")}>Review Order Billing</button></details>:Boolean(onManagement)&&<button onClick={()=>onManagement?.()}>Deliveries & Cases</button>}{Boolean(onProduction)&&<button onClick={()=>onProduction?.()}>Production Handoff</button>}<details className="orderMenuSection"><summary>Details & Labels<ChevronDownIcon/></summary>{!hideWorkspace&&<button disabled={busy||!can("orders.edit")} onClick={() => onSetup()}>Edit Order</button>}
        <button onClick={() => onLabels()}>Create Labels</button>
        </details><details className="orderMenuSection orderMenuMaintenance"><summary>Manage Order<ChevronDownIcon/></summary>{onCancel&&<button type="button" disabled={busy||!can("orders.edit")} onClick={onCancel}>{order.status==="Cancelled"?"Reopen Order":"Cancel Order"}</button>}<button disabled={busy||!can("orders.edit")} onClick={() => onArchive()}>{order.archived ? "Restore Order" : "Archive Order"}</button>
        {membership?.role === "owner" && <button disabled={busy} className="dangerText" onClick={() => onDelete()}>Delete Order</button>}
      </details></div></details>);}
