"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SeikoOrder } from "./lib/order-domain";
import { CloseIcon, SearchIcon } from "./ui-icons";

export function BillSourcePicker({ orders, value, onChange }: {
  orders: SeikoOrder[];
  value: string;
  onChange: (orderId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(50);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const available = orders.filter(order => !order.archived && order.status !== "Cancelled");
  const search = query.trim().toLocaleLowerCase();
  const digits = search.replace(/\D/g, "");
  const phoneSearch = /^[+\d\s().-]+$/.test(search) && digits.length > 0;
  const matches = available.filter(({ details }) =>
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
      <div className="billSourceInput">
        <select id="invoice-bill-source" aria-label="Bill Source" value={value} onChange={event => onChange(event.target.value)}>
          <option value="">Standalone Bill · No Order</option>
          {available.map(order => <option key={order.orderId} value={order.orderId}>{order.details.orderNo} · {order.details.clientName}</option>)}
        </select>
        <button ref={trigger} type="button" aria-label="Search Bill Source" title="Search orders" onClick={() => { setQuery(""); setLimit(50); setOpen(true); }}><SearchIcon/></button>
      </div>
    </div>
    {open && createPortal(<dialog ref={dialog} className="billSourceDialog" aria-label="Find Bill Source" onCancel={event => { event.preventDefault(); event.stopPropagation(); setOpen(false); }}>
      <header><h2>Find Bill Source</h2><button type="button" aria-label="Close Bill Source Search" onClick={() => setOpen(false)}><CloseIcon/></button></header>
      <label>Search Orders<input type="search" value={query} placeholder="Order number, client, contact or phone" onChange={event => { setQuery(event.target.value); setLimit(50); }}/></label>
      <div className="billSourceResults">
        {!search && <button type="button" onClick={() => choose("")}>Standalone Bill · No Order</button>}
        {matches.slice(0, limit).map(order => <button type="button" key={order.orderId} onClick={() => choose(order.orderId)}>
          <strong>{order.details.orderNo} · {order.details.clientName}</strong>
          <span>{[order.details.contactPerson, order.details.contactNumber].filter(Boolean).join(" · ")}</span>
        </button>)}
        {matches.length === 0 && <p role="status">No matching orders.</p>}
      </div>
      {matches.length > limit && <button type="button" onClick={() => setLimit(current => current + 50)}>Show More Orders</button>}
    </dialog>, document.body)}
  </>;
}
