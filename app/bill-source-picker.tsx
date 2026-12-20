"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {formatInr,unappliedOrderPayment,type SeikoPaymentRecord} from "./lib/seiko-billing";
import type { SeikoOrder } from "./lib/order-domain";
import { CloseIcon, SearchIcon } from "./ui-icons";

export function BillSourcePicker({ orders, value, onChange, payments=[] }: {
  orders: SeikoOrder[];
  payments?:SeikoPaymentRecord[];
  value: string;
  onChange: (orderId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(50);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const available = orders.filter(order => !order.archived && order.status !== "Cancelled");
  const selected = orders.find(order => order.orderId === value);
  const search = query.trim().toLocaleLowerCase();
  const digits = search.replace(/\D/g, "");
  const phoneSearch = /^[+\d\s().-]+$/.test(search) && digits.length > 0;
  const advances=new Map<string,{amount:number;receipts:string[]}>();
  for(const payment of payments){
    if(!payment.orderId||payment.invoiceId||payment.refundOf)continue;
    const info=advances.get(payment.orderId)||{amount:0,receipts:[]};
    info.amount+=unappliedOrderPayment(payment);
    info.receipts.push(payment.receiptNumber);
    advances.set(payment.orderId,info);
  }
  const matches = available.filter(({ details,orderId }) =>
    advances.get(orderId)?.receipts.some(number=>number.toLowerCase().includes(search)) ||
    [details.orderNo, details.clientName, details.contactPerson, details.contactNumber]
      .some(text => String(text || "").toLocaleLowerCase().includes(search)) ||
    phoneSearch && String(details.contactNumber || "").replace(/\D/g, "").includes(digits)
  );

  useEffect(() => {
    if (!open) return;
    const previous = trigger.current;
    dialog.current?.showModal();
    dialog.current?.querySelector("input")?.focus();
    return () => previous?.focus();
  }, [open]);

  function choose(orderId: string) {
    onChange(orderId);
    setOpen(false);
  }

  return <>
    <div className="billSourceField">
      <label htmlFor="invoice-bill-source">Bill Source</label>
      <button id="invoice-bill-source" className="billSourceTrigger" data-order-id={value} ref={trigger} type="button" aria-label="Search Bill Source" aria-haspopup="dialog" onClick={() => { setQuery(""); setLimit(50); setOpen(true); }}>
        <span>{value ? selected ? `${selected.details.orderNo} · ${selected.details.clientName}` : "Selected order unavailable" : "Standalone Bill · No Order"}</span><SearchIcon/>
      </button>
    </div>
    {open && createPortal(<dialog ref={dialog} className="billSourceDialog" aria-label="Find Bill Source" onCancel={event => { event.preventDefault(); event.stopPropagation(); setOpen(false); }}>
      <header><h2>Find Bill Source</h2><button type="button" aria-label="Close Bill Source Search" onClick={() => setOpen(false)}><CloseIcon/></button></header>
      <label>Search Orders<input type="search" value={query} placeholder={payments.length?"Order, receipt, client, contact or phone":"Order number, client, contact or phone"} onChange={event => { setQuery(event.target.value); setLimit(50); }}/></label>
      <div className="billSourceResults">
        {!search && <button type="button" onClick={() => choose("")}>Standalone Bill · No Order</button>}
        {matches.slice(0, limit).map(order => <button type="button" data-order-id={order.orderId} key={order.orderId} onClick={() => choose(order.orderId)}>
          <strong>{order.details.orderNo} · {order.details.clientName}</strong>
          <span>{[order.details.contactPerson, order.details.contactNumber].filter(Boolean).join(" · ")}</span>
          {advances.has(order.orderId)&&<span>Available advance: {formatInr(advances.get(order.orderId)!.amount)}</span>}
        </button>)}
        {matches.length === 0 && <p role="status">No matching orders.</p>}
      </div>
      {matches.length > limit && <button type="button" onClick={() => setLimit(current => current + 50)}>Show More Orders</button>}
    </dialog>, document.body)}
  </>;
}
