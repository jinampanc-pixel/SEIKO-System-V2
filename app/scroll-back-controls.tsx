"use client";
import {useEffect} from "react";

// Reveal the original control, keeping the screen's own history and draft guards.
export function ScrollBackControls(){
 useEffect(()=>{
  const active=new Map<HTMLElement,number>();
  let timer=0,frame=0;
  function hide(){
   for(const button of active.keys()){
    button.removeAttribute("data-scroll-back");
    button.style.removeProperty("--back-offset");
   }
   active.clear();
  }
  function show(){
   frame=0;
   for(const button of document.querySelectorAll<HTMLElement>(".appBackControl")){
    if(!button.getClientRects().length||button.closest("[inert],[hidden]"))continue;
    let top=0;
    for(let parent=button.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
     if(/auto|scroll/.test(getComputedStyle(parent).overflowY)){
      top=Math.max(top,parent.getBoundingClientRect().top);
      break;
     }
    }
    const original=button.getBoundingClientRect().top-(active.get(button)??0);
    const offset=Math.max(0,top+12-original);
    active.set(button,offset);
    button.style.setProperty("--back-offset",offset+"px");
    button.dataset.scrollBack="shown";
   }
   window.clearTimeout(timer);
   timer=window.setTimeout(hide,2000);
  }
  function reveal(){
   if(!frame)frame=window.requestAnimationFrame(show);
  }
  // Wheel and touch also work at the page boundary and on short screens.
  const events=["scroll","wheel","touchmove"];
  for(const event of events)document.addEventListener(event,reveal,{capture:true,passive:true});
  return()=>{
   for(const event of events)document.removeEventListener(event,reveal,true);
   window.cancelAnimationFrame(frame);
   window.clearTimeout(timer);
   hide();
  };
 },[]);
 return null;
}
