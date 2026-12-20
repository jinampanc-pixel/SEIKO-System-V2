"use client";
import {useId,useRef,useState} from "react";
import "./recent-sort.css";

export {recentFirst,sortedRows,updatedTime} from "./lib/recent-sort";

const updates={updatedDesc:"Last updated first",updated:"Least recently updated"};
const standard={original:"Original order"};
export const orderSorts={orderDesc:"Order number ↓",order:"Order number ↑",client:"Client A–Z",clientDesc:"Client Z–A",delivery:"Delivery date · earliest",deliveryDesc:"Delivery date · latest",dateDesc:"Order date · newest",date:"Order date · oldest"};
export const labelSorts={dateDesc:"Created · newest",date:"Created · oldest",name:"Label name A–Z",nameDesc:"Label name Z–A",client:"Client A–Z",clientDesc:"Client Z–A",orderDesc:"Order number ↓",order:"Order number ↑"};
export const billingSorts={dateDesc:"Date · newest",date:"Date · oldest",numberDesc:"Number ↓",number:"Number ↑",client:"Client A–Z",clientDesc:"Client Z–A",amountDesc:"Amount · highest",amount:"Amount · lowest",orderDesc:"Order number ↓",order:"Order number ↑"};
export const handoffSorts={dateDesc:"Created · newest",date:"Created · oldest",numberDesc:"Handoff number ↓",number:"Handoff number ↑",name:"Handoff name A–Z",nameDesc:"Handoff name Z–A",status:"Status A–Z"};

export function useRecentSort(list:string,onChange?:()=>void,choices:Record<string,string>=standard){
  const [recent,setRecent]=useState("updatedDesc");
  const options:Record<string,string>={...updates,...choices};
  const id=useId();
  const menu=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const sortControl=<>
    <button ref={trigger} type="button" className="recentSortControl" aria-label={"Sort "+list}
      title={"Sort "+list+" · "+options[recent]} popoverTarget={id} data-sorted={recent!=="updatedDesc"}
      onClick={event=>{
        const box=event.currentTarget.getBoundingClientRect(),panel=menu.current;
        if(!panel)return;
        const below=window.innerHeight-box.bottom-14,above=box.top-14;
        const up=below<320&&above>below;
        panel.style.left=Math.max(8,Math.min(box.left,window.innerWidth-248))+"px";
        panel.style.top=up?"auto":box.bottom+6+"px";
        panel.style.bottom=up?window.innerHeight-box.top+6+"px":"auto";
        panel.style.maxHeight=Math.max(80,up?above:below)+"px";
      }}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 5h13M3 11h9M3 17h5M18 9v11m-4-4 4 4 4-4"/>
      </svg>
    </button>
    <div popover="auto" ref={menu} id={id} className="listSortPanel" role="group" aria-label={"Sort "+list+" by"}
      onToggle={e=>{if(e.currentTarget.matches(":popover-open"))e.currentTarget.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();}}
      onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget as Node)&&e.relatedTarget!==trigger.current)e.currentTarget.hidePopover();}}>
      {Object.entries(options).map(([key,label])=><button type="button" key={key} aria-pressed={recent===key} onClick={()=>{
        menu.current?.hidePopover();
        trigger.current?.focus();
        if(key!==recent){setRecent(key);onChange?.();}
      }}>{label}</button>)}
    </div>
  </>;
  return {recent,sortControl};
}
