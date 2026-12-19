"use client";
import {Children,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {useAccess} from "./access-control";
import {pricingRuleIssues} from "./lib/order-commerce";
import type {SeikoOrder} from "./lib/order-domain";
import "./order-setup-dialogs.css";

export function OrderSetupDialogs({order,onChange,busy,children}:{order:SeikoOrder;onChange:(order:SeikoOrder)=>void;busy:boolean;children:ReactNode}){
 const {can}=useAccess();
 const [step,setStep]=useState<number|null>(null);
 const snapshot=useRef(order);
 const dialog=useRef<HTMLDialogElement>(null);
 const details=order.details;
 const named=order.products.filter(p=>p.name.trim());
 const rules=order.commerce?.rules||[];
 const sections=[
  {name:"Client Details",description:[details.clientName,details.contactNumber,details.deliveryDate].filter(Boolean).join(" · ")||"Name, phone and delivery",ready:Boolean(details.clientName.trim()&&details.contactNumber?.trim()&&(!details.attnRequired||details.contactPerson.trim()))},
  {name:"Person Details",description:order.fields.length?order.fields.length+" · "+order.fields.map(f=>f.name||"Unnamed field").join(", "):"Add fields for garment entries",ready:order.fields.length>0&&order.fields.every(f=>f.name.trim())},
  {name:"Product Details",description:named.length?named.length+" · "+named.map(p=>p.name).join(", "):"Products, quantities and measurements",ready:named.length>0&&named.length===order.products.length},
  ...(can("financials.view")?[{name:"Pricing",description:rules.length?rules.length+" pricing "+(rules.length===1?"rule":"rules"):"Set rates and conditions",ready:rules.length>0&&!Object.values(pricingRuleIssues(order)).some(list=>list.length)}]:[])
 ];
 useLayoutEffect(()=>{
  const el=dialog.current;
  if(!el||step===null)return;
  const previous=document.body.style.overflow;
  document.body.style.overflow="hidden";
  el.showModal();
  el.querySelector<HTMLElement>(".setupDialogBody")?.focus();
  return ()=>{el.close();document.body.style.overflow=previous;};
 },[step]);
 function open(index:number){snapshot.current=order;setStep(index);}
 function cancel(){
  if(busy)return;
  if(snapshot.current!==order)onChange(snapshot.current);
  setStep(null);
 }
 return <>
  <nav className="setupSummaryList" aria-label="Order Sections">
   {sections.map(({name,description,ready},index)=><button type="button" className="setupSummaryRow" aria-label={"Edit "+name} aria-haspopup="dialog" key={name} disabled={busy} onClick={()=>open(index)}>
    <span className="setupProgress" data-ready={ready} aria-hidden="true">{ready?"✓":index+1}</span>
    <strong>{name}</strong><span className="setupDescription">{description}</span>
    <span className="setupEdit">Edit <span aria-hidden="true">›</span></span>
   </button>)}
  </nav>
  {step!==null&&sections[step]&&<dialog ref={dialog} key={step} className="setupFormDialog" data-step={step} aria-label={sections[step].name} onCancel={e=>{e.preventDefault();cancel();}}>
   <header><h2>{sections[step].name}</h2><small>{step+1} / {sections.length}</small></header>
   <div className="setupDialogBody" tabIndex={-1}>{Children.toArray(children)[step]}</div>
   <footer><button type="button" className="secondary" disabled={busy} onClick={cancel}>Cancel</button>
    <button type="button" className={step===sections.length-1?"primary":"secondary"} disabled={busy} onClick={()=>setStep(null)}>Done</button>
    {step<sections.length-1&&<button type="button" className="primary" disabled={busy} onClick={()=>open(step+1)}>Save &amp; Next</button>}
   </footer>
  </dialog>}
 </>;
}
