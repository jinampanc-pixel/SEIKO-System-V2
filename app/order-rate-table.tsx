"use client";
import type {PriceRule} from "./lib/order-commerce";
import {pricingFields,type RateRow,type RateTable,type SeikoOrder} from "./lib/order-domain";
import {RuleValuePicker} from "./rule-conditions";
import "./order-rate-table.css";

type Props={order:SeikoOrder;rule:PriceRule;options:Record<string,string[]>;update:(patch:Partial<PriceRule>)=>void};
export function OrderRateTable({order,rule,options,update}:Props){
 const table=rule.rateTable;
 if(!table)return null;
 const fields=pricingFields(order);
 const change=(patch:Partial<RateTable>)=>update({rateTable:{...table,...patch}});
 const updateRow=(index:number,patch:Partial<RateRow>)=>change({rows:table.rows.map((row,i)=>i===index?{...row,...patch}:row)});
 const names=table.fields.map(id=>fields.find(field=>field.id===id)?.name||"Missing field");
 const setField=(index:number,id:string)=>{
  const keep=(_:unknown,i:number)=>i!==index;
  change({
   fields:id?table.fields.map((key,i)=>i===index?id:key):table.fields.filter(keep),
   rows:table.rows.map(row=>({...row,matches:id?row.matches.map((value,i)=>i===index?"":value):row.matches.filter(keep).map(value=>table.fields.length===2&&value===null?"":value)}))
  });
 };
 return <section className="variablePrices" aria-label="Variable rates">
  <strong>Price Varies By</strong>
  <div className="priceDimensions">
   {table.fields.map((id,i)=><div key={i}>
    <select aria-label={"Pricing field "+(i+1)} value={id} onChange={e=>setField(i,e.target.value)}>
     {!fields.some(f=>f.id===id)&&<option value={id} disabled>Choose field</option>}
     {fields.filter(f=>f.id===id||!table.fields.includes(f.id)).map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
    </select>
    <button type="button" className="secondary" aria-label={"Remove pricing field "+(i+1)} onClick={()=>setField(i,"")}>×</button>
   </div>)}
   <select aria-label="Add pricing field" value="" onChange={e=>{
    const id=e.target.value;if(!id)return;
    change({fields:[...table.fields,id],rows:table.rows.map(row=>({...row,matches:[...row.matches,table.fields.length?null:""]}))});
   }}><option value="">{table.fields.length?"+ Add Field":"Choose Field"}</option>
    {fields.filter(f=>!table.fields.includes(f.id)).map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
   </select>
  </div>
  {table.fields.length>0&&<>
   <small>Choose values or type a list or range such as 1–4. All fields in a row must match. Any accepts every value.</small>
   {table.rows.map((row,i)=><div className="rateLine" key={i} role="group" aria-label={"Rate row "+(i+1)}>
    {table.fields.map((id,j)=>{
     const label=names[j]+" for rate "+(i+1);
     const setMatch=(value:string|null)=>updateRow(i,{matches:row.matches.map((v,k)=>k===j?value:v)});
     const match=row.matches[j];
     return <div key={id} className="rateMatch">
      <div><b>{names[j]}</b>{table.fields.length>1&&<label><input type="checkbox" checked={match===null} aria-label={"Any "+label} onChange={e=>setMatch(e.target.checked?null:"")}/>Any</label>}</div>
      {match!==null&&(options[id]?.length?<RuleValuePicker label={label} value={match} options={options[id]} onChange={setMatch}/>:<input aria-label={label} placeholder="Value, list or range" value={match} onChange={e=>setMatch(e.target.value)}/>)}
     </div>;
    })}
    <label>Rate ₹<input type="number" inputMode="decimal" min="0" step="0.01" aria-label={"Rate "+(i+1)} value={row.rate??""} onChange={e=>updateRow(i,{rate:e.target.value===""?null:Number(e.target.value)})}/></label>
    <button type="button" className="secondary" aria-label={"Remove rate "+(i+1)} disabled={table.rows.length===1} onClick={()=>change({rows:table.rows.filter((_,k)=>k!==i)})}>×</button>
   </div>)}
   <div className="rateTableActions">
    <button type="button" className="secondary" disabled={table.rows.length>=100} onClick={()=>change({rows:[...table.rows,{matches:table.fields.map(()=>""),rate:null}]})}>+ Add Rate</button>
    <label><input type="checkbox" checked={table.useDefault} onChange={e=>change({useDefault:e.target.checked})}/>Use Default Rate</label>
    {table.useDefault&&<label>Default Rate ₹<input type="number" min="0" step="0.01" value={rule.rate} onChange={e=>update({rate:Number(e.target.value)})}/></label>}
   </div>
   {table.useDefault&&<small>Applies only when values are known and no row matches.</small>}
  </>}
 </section>;
}
