import { useState } from "react";
import { requestBillingProfile, type ProfileState } from "./billing-profile-editor";
import type { BillingFormat } from "./lib/billing-profile";
import type { BillingCopies, BillingPaper } from "./lib/seiko-billing-print";
import type { SeikoCommercialDocument } from "./lib/seiko-billing";

type Style = Partial<Pick<SeikoCommercialDocument,"supplier"|"signatory"|"showSignatory"|"showSignature"|"showStamp"|"showSigningDate"|"showTerms"|"terms">>;
export function DocumentFormats({state,kind,value,paper,copies,apply,allowTwoUp=true}:{
 state:ProfileState;kind:BillingFormat["kind"];value:Style;paper:BillingPaper;copies:BillingCopies;
 allowTwoUp?:boolean;apply:(patch:Style,paper:BillingPaper,copies:BillingCopies)=>void;
}){
 const [selected,select]=useState(""),[name,setName]=useState(""),[editing,edit]=useState<"save"|"rename"|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 if(!state.isOwner)return null;
 const formats=state.profile.formats||[],options=formats.filter(f=>f.kind===kind);
 const current=options.find(f=>f.id===selected);
 function applyFormat(id:string){
  edit(null);setError("");select(id);
  const f=options.find(item=>item.id===id);
  if(!f)return;
  const signatory=state.profile.signatories.find(s=>s.id===f.signatoryId);
  if(f.signatoryId&&!signatory){setError("The saved signatory is unavailable. Choose another format.");return;}
  const patch:Style={showSignature:f.showSignature,showStamp:f.showStamp,showSigningDate:f.showSigningDate,showSignatory:f.showSignatory,signatory};
  if(kind!=="payment_receipt"){patch.showTerms=f.showTerms;patch.terms=f.terms;}
  if(value.supplier)patch.supplier={...value.supplier,showBank:f.showBank,showUpi:f.showUpi,showQr:f.showQr};
  apply(patch,!allowTwoUp&&f.paper==="a5-on-a4"?"a5":f.paper,f.copies);
 }
 async function save(){
  const title=name.trim();
  if(!title||busy)return;
  if(options.some(f=>f.name.toLowerCase()===title.toLowerCase()&&(editing!=="rename"||f.id!==selected))){setError("Choose another name for this format.");return;}
  const item:BillingFormat=editing==="rename"&&current?{...current,name:title}:{
   id:crypto.randomUUID(),kind,name:title,paper:!allowTwoUp&&paper==="a5-on-a4"?"a5":paper,copies:copies==="separate"?"both":copies,
   showTerms:!!value.showTerms,terms:value.showTerms?value.terms||"":"",
   showSignatory:value.showSignatory!==false,showSignature:!!value.showSignature,showStamp:!!value.showStamp,
   showSigningDate:!!value.showSigningDate,signatoryId:value.signatory?.id||"",
   showBank:!!value.supplier?.showBank,showUpi:!!value.supplier?.showUpi,showQr:!!value.supplier?.showQr
  };
  setBusy(true);setError("");
  try{
   await requestBillingProfile({operation:"save",version:state.version,profile:{...state.profile,formats:editing==="rename"?formats.map(f=>f.id===selected?item:f):[...formats,item]}});
   select(item.id);edit(null);
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <div className="billingFull documentFormats">
  <details><summary>Format{current?" · "+current.name:""}</summary>
   <div>
    {options.length>0&&<select aria-label="Saved Format" disabled={busy} value={selected} onChange={e=>applyFormat(e.target.value)}>
     <option value="">Choose Format</option>{options.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
    </select>}
    {current&&<button type="button" className="secondary" disabled={busy} onClick={()=>applyFormat(selected)}>Apply</button>}
    {!editing?<><button type="button" className="secondary" onClick={()=>{setName("");edit("save");setError("");}}>Save as Format</button>
    {current&&<button type="button" className="secondary" onClick={()=>{setName(current.name);edit("rename");setError("");}}>Rename</button>}</>:<>
    <input aria-label="Format Name" placeholder="Format name" maxLength={60} disabled={busy} value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void save();}}}/>
    <button type="button" className="primary" disabled={busy||!name.trim()} onClick={()=>void save()}>Save Format</button>
    <button type="button" className="secondary" disabled={busy} onClick={()=>{edit(null);setError("");}}>Cancel Format</button></>}
    {error&&<p role="alert">{error}</p>}
   </div>
  </details>
 </div>;
}
