type Value=string|number|undefined;
const collator=new Intl.Collator("en",{numeric:true,sensitivity:"base"});
export function sortedRows<T>(rows:T[],key:string,value:(row:T,field:string)=>Value){
  if(key==="original")return rows;
  const field=key.replace(/Desc$/,"");
  const direction=key===field?1:-1;
  // Compute expensive values (such as invoice totals) once. Empty values always come last.
  return rows.map(row=>({row,v:value(row,field)})).sort(({v:a},{v:b})=>{
    if(a===undefined||a==="")return b===undefined||b===""?0:1;
    if(b===undefined||b==="")return -1;
    return direction*(typeof a==="number"&&typeof b==="number"?a-b:collator.compare(String(a),String(b)));
  }).map(item=>item.row);
}
export function updatedTime(row:{updatedAt?:string;createdAt?:string},extra?:string){
  return Math.max(Date.parse(row.updatedAt||"")||0,Date.parse(row.createdAt||"")||0,Date.parse(extra||"")||0)||undefined;
}
export function recentFirst<T extends {updatedAt?:string;createdAt?:string}>(rows:T[],key:string|boolean,extra?:(row:T)=>string|undefined){
  return sortedRows(rows,key===true?"updatedDesc":key===false?"original":key,row=>updatedTime(row,extra?.(row)));
}
