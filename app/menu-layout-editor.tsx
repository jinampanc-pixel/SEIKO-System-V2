"use client";
import {useEffect,useState} from "react";
import {useAccess} from "./access-control";
import {canAccess,type Module} from "./lib/foundation";
import {menuOrderKey,readMenuOrder,hiddenMenuItems} from "./menu-arrangement";

type Item=[string,string,Module?];
const main:Item[]=[["Home","⌂"],["Orders","≡","orders"],["Labels","▤","labels"],["Scan","⌗","scan"],["Trace","◎","trace"],["Production","•","production"],["Inventory","•","inventory"],["Sales","•","sales"],["Delivery","•","delivery"],["Clients","◎"],["Catalog","◇"],["Billing","₹"]];

export function MenuLayoutEditor(){
 const {membership,can,businessId}=useAccess();
 const [hidden,setHidden]=useState<string[]>([]);
 const [error,setError]=useState("");
 useEffect(()=>{
   const sync=()=>setHidden(hiddenMenuItems(readMenuOrder(businessId)));
   sync();
   window.addEventListener("storage",sync);
   window.addEventListener("jinam:menu-order-changed",sync);
   return ()=>{
     window.removeEventListener("storage",sync);
     window.removeEventListener("jinam:menu-order-changed",sync);
   };
 },[businessId]);
 const save=(next?:string[])=>{
   try{
     if(next)localStorage.setItem(menuOrderKey(businessId),JSON.stringify({...readMenuOrder(businessId),hidden:next}));
     else localStorage.removeItem(menuOrderKey(businessId));
     setError("");
     window.dispatchEvent(new Event("jinam:menu-order-changed"));
   }catch{setError("Could not save menu settings. Check browser storage and try again.");}
 };
 const row=([label,icon]:Item)=>{
   const id=label.toLowerCase(),shown=!hidden.includes(id);
   const fixed=["Settings","Sign Out","My Access"].includes(label);
   return <button type="button" className="nav" key={label} aria-label={label}
     role={fixed?undefined:"switch"} aria-checked={fixed?undefined:shown}
     onClick={fixed?undefined:()=>save(shown?[...hidden,id]:hidden.filter(key=>key!==id))}>
     <span aria-hidden="true">{icon}</span><small>{label}</small>
     {fixed?<span className="menuFixed">Always visible</span>:<span aria-hidden="true" className="menuVisibility"/>}
   </button>;
 };
 return <section className="menuLayoutEditor" aria-label="Menu Layout">
   <header><h3>Menu Layout</h3><button type="button" className="secondary" onClick={()=>save()}>Reset Menu</button></header>
   <p>Switch items on or off. Drag the handles or use ↑ and ↓ to reorder. Changes save automatically for this business in this browser.</p>
   <p>Hiding a shortcut keeps its data and permissions intact.</p>
   {error&&<p role="alert">{error}</p>}
   <div className="menuLayoutPreview menuArrangeEditing" aria-label="Menu Item Arrangement">
     {main.filter(([label,,module])=>label==="Billing"?can("financials.view"):!module||canAccess(membership,module)).map(row)}
     <div className="moduleMenuSettings">
       {row(["MeTh Jobs","↔"])}{row(["Settings","⚙"])}{row(["Help & Training","?"])}
       {!can("users.manage")&&row(["My Access","◉"])}{row(["Sign Out","↪"])}
     </div>
   </div>
 </section>;
}
