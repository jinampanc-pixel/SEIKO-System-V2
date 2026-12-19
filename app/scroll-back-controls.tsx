"use client";
import {useEffect} from "react";

// Use the original button so navigation and draft guards stay with their owner.
export function ScrollBackControls(){
 useEffect(()=>{
  const positions=new WeakMap<Element,number>();
  let active:HTMLElement|null=null;
  let touchY=0,touchX=0;
  function hide(){
   if(!active)return;
   active.removeAttribute("data-scroll-back");
   active.style.removeProperty("--back-top");
   active.style.removeProperty("--back-left");
   active=null;
  }
  function update(target:EventTarget|null,up:boolean){
   if(!up){hide();return;}
   const source=target instanceof Element?target:document.body;
   const scope=source.closest('dialog[open],[role="dialog"],.seikoPhase2Surface')||document;
   const button=Array.from(scope.querySelectorAll<HTMLElement>(".appBackControl")).find(el=>
    el.getClientRects().length&&!el.closest("[inert],[hidden]")&&getComputedStyle(el).visibility==="visible");
   if(!button)return;
   if(active!==button)hide();
   active=button;
   const surface=button.closest(".seikoPhase2Surface");
   // A dialog may scroll its body independently of its frame. Inserting a
   // row during scroll changes scrollTop and can trigger a show/hide loop.
   const dialog=button.closest('dialog[open],[role="dialog"]');
   if(dialog){
    const bounds=(dialog.querySelector(".orderActionDialogHead")||dialog).getBoundingClientRect();
    button.style.setProperty("--back-top",Math.max(8,(dialog.matches(".orderActionDialog")?bounds.bottom:bounds.top)+8)+"px");
    button.style.setProperty("--back-left",Math.max(8,bounds.left+12)+"px");
    button.dataset.scrollBack="floating";
    return;
   }
   const host=surface||document.scrollingElement;
   if(!host||host.scrollTop<=0){
    button.dataset.scrollBack="shown";
    return;
   }
   const header=surface?.querySelector(".phase2BrandHeader")||document.querySelector(".app .topbar,.labelCreateTopbar");
   const bottom=header?.getBoundingClientRect().bottom??0;
   button.style.setProperty("--back-top",Math.max(12,bottom+12)+"px");
   button.dataset.scrollBack="floating";
  }
  function scroll(event:Event){
   const host=event.target===document?document.scrollingElement:event.target;
   if(!(host instanceof Element))return;
   const y=Math.max(0,host.scrollTop),previous=positions.get(host)??0;
   positions.set(host,y);
   // Nested forms also scroll automatically when a field takes focus or
   // collapses. Only explicit wheel/touch gestures reveal Back there.
   if(y===previous||host!==document.scrollingElement&&!host.matches(".seikoPhase2Surface"))return;
   update(host,y<previous);
  }
  // A single upward gesture also works at the top or on a short page.
  function wheel(event:WheelEvent){
   if(!event.ctrlKey&&Math.abs(event.deltaY)>Math.abs(event.deltaX))update(event.target,event.deltaY<0);
  }
  function start(event:TouchEvent){
   if(event.touches.length===1){touchY=event.touches[0].clientY;touchX=event.touches[0].clientX;}
  }
  function move(event:TouchEvent){
   if(event.touches.length!==1)return;
   const point=event.touches[0],dy=point.clientY-touchY;
   if(Math.abs(dy)<4||Math.abs(dy)<=Math.abs(point.clientX-touchX))return;
   update(event.target,dy>0);
   start(event);
  }
  const controller=new AbortController();
  const options={capture:true,passive:true,signal:controller.signal};
  document.addEventListener("scroll",scroll,options);
  document.addEventListener("wheel",wheel,options);
  document.addEventListener("touchstart",start,options);
  document.addEventListener("touchmove",move,options);
  document.addEventListener("click",event=>{
   if(event.target instanceof Element&&event.target.closest(".appBackControl,.moduleMenu,.globalHomeLogo"))hide();
  },options);
  return()=>{controller.abort();hide();};
 },[]);
 return null;
}
