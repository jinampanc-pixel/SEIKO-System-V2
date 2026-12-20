// Keep equal and undated rows in source order. Never reorder the stored array.
export function recentFirst<T extends {updatedAt?:string;createdAt?:string}>(rows:T[], enabled:boolean, extra?:(row:T)=>string|undefined){
  if(!enabled)return rows;
  return rows.map(row=>({row,time:Math.max(Date.parse(row.updatedAt||"")||0, Date.parse(row.createdAt||"")||0, extra ? Date.parse(extra(row)||"")||0 : 0)}))
    .sort((a,b)=>b.time-a.time).map(item=>item.row);
}
