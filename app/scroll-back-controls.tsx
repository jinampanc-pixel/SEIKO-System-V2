"use client";
import {useEffect} from "react";

// Use the original button so navigation and draft guards stay with their owner.
export function ScrollBackControls(){
 useEffect(()=>{
  let active:HTMLElement|null=null;
  let hideTimer:number|undefined;
  let touchY=0,touchX=0,tracking=false;
  function hide(){
   window.clearTimeout(hideTimer);
   hideTimer=undefined;
   if(!active)return;
   active.removeAttribute("data-scroll-back");
   active.style.removeProperty("--back-top");
   active.style.removeProperty("--back-left");
   active=null;
  }
  function update(target:EventTarget|null,up:boolean){
   if(!up){hide();return;}
   const source=target instanceof Element?target:document.body;
   const scope=document.querySelector('dialog:modal')||source.closest('dialog[open],[role="dialog"],.seikoPhase2Surface')||document;
   const button=Array.from(scope.querySelectorAll<HTMLElement>(".appBackControl")).find(el=>
    el.getClientRects().length&&!el.closest("[inert],[hidden]")&&getComputedStyle(el).visibility==="visible");
   if(!button){hide();return;}
   if(active!==button)hide();
   active=button;
   position(button);
   window.clearTimeout(hideTimer);
   hideTimer=window.setTimeout(hide,1500);
  }
  function position(button:HTMLElement){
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
  // Layout changes, browser restoration and elastic overscroll can move
  // scrollTop in either direction. They must never summon a hidden button.
  function scroll(){
   if(!active)return;
   if(!active.isConnected){hide();return;}
   position(active);
  }
  function wheel(event:WheelEvent){
   if(event.ctrlKey||event.shiftKey||Math.abs(event.deltaY)<=Math.abs(event.deltaX))return;
   update(event.target,event.deltaY<0);
  }
  function start(event:TouchEvent){
   tracking=event.touches.length===1;
   if(tracking){touchY=event.touches[0].clientY;touchX=event.touches[0].clientX;}
  }
  function move(event:TouchEvent){
   if(!tracking||event.touches.length!==1)return;
   const point=event.touches[0],dy=point.clientY-touchY,dx=point.clientX-touchX;
   if(Math.max(Math.abs(dy),Math.abs(dx))<10)return;
   if(Math.abs(dx)>=Math.abs(dy)){tracking=false;return;}
   update(event.target,dy>0);
   start(event);
  }
  function key(event:KeyboardEvent){
   if(event.altKey||event.ctrlKey||event.metaKey||event.target instanceof Element&&event.target.closest("input,textarea,select,[contenteditable]"))return;
   if(["PageUp","Home","ArrowUp"].includes(event.key))update(event.target,true);
   if(["PageDown","End","ArrowDown","Escape"].includes(event.key))hide();
  }
  const controller=new AbortController();
  const options={capture:true,passive:true,signal:controller.signal};
  document.addEventListener("keydown",key,options);
  window.addEventListener("resize",scroll,options);
  document.addEventListener("scroll",scroll,options);
  document.addEventListener("wheel",wheel,options);
  document.addEventListener("touchstart",start,options);
  document.addEventListener("touchmove",move,options);
  document.addEventListener("click",hide,options);
  return()=>{controller.abort();hide();};
 },[]);
 return null;
}
