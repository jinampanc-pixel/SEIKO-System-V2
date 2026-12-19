"use client";
import {useEffect} from "react";

// Move the actual Back control so its navigation and unsaved-change guards stay intact.
export function ScrollBackControls(){
 useEffect(()=>{
  const positions=new WeakMap<Element,number>();
  const active=new Map<HTMLElement,number>();
  function reset(button:HTMLElement){
   button.removeAttribute("data-scroll-back");
   button.style.removeProperty("--back-offset");
   active.delete(button);
  }
  function scroll(event:Event){
   const host=event.target===document?document.scrollingElement:event.target;
   if(!(host instanceof Element))return;
   const y=Math.max(0,host.scrollTop);
   const previous=positions.get(host)??0;
   if(y===previous)return;
   positions.set(host,y);
   const top=host===document.scrollingElement?0:host.getBoundingClientRect().top;
   for(const button of host.querySelectorAll<HTMLElement>(".appBackControl")){
    if(!button.getClientRects().length){reset(button);continue;}
    let parent=button.parentElement;
    while(parent&&parent!==host){
     if(getComputedStyle(parent).position==="fixed"||parent.scrollHeight>parent.clientHeight&&/auto|scroll/.test(getComputedStyle(parent).overflowY))break;
     parent=parent.parentElement;
    }
    if(parent!==host)continue;
    const original=button.getBoundingClientRect().top-(active.get(button)??0);
    if(y<8||original>=top+12){reset(button);continue;}
    const offset=Math.max(0,top+12-original);
    active.set(button,offset);
    button.style.setProperty("--back-offset",offset+"px");
    button.dataset.scrollBack=y<previous?"shown":"hidden";
   }
   for(const button of active.keys())if(!button.isConnected)active.delete(button);
  }
  document.addEventListener("scroll",scroll,{capture:true,passive:true});
  return()=>{document.removeEventListener("scroll",scroll,true);active.forEach((_,button)=>reset(button));};
 },[]);
 return null;
}
