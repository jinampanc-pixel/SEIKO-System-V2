"use client";
import { useCallback, useContext, useEffect, useState, useRef } from 'react';
import { NavigationActive } from './retained-screen';
import type { Module } from './lib/foundation';
import {appConfirm} from './app-confirm';
let navigationDepth=0;
let navigationPending=false;
export function appNavigationApproved(){return navigationDepth>0;}
export function requestAppNavigation(action:()=>void){
 if(navigationDepth||typeof window==='undefined'){action();return;}
 if(navigationPending)return;
 const messages:string[]=[];
 const allowed=window.dispatchEvent(new CustomEvent('jinam:before-navigation',{cancelable:true,detail:{messages}}));
 const run=()=>{navigationDepth++;try{action();}finally{navigationDepth--;}};
 if(allowed){run();return;}
 if(messages.length){navigationPending=true;void appConfirm([...new Set(messages)].join('\n')).then(yes=>{navigationPending=false;if(yes)run();}).finally(()=>{navigationPending=false;});}
}
export function useUnsavedNavigation(dirty:boolean,message='Leave without saving these changes?'){
 const active=useContext(NavigationActive);
 useEffect(()=>{if(!dirty||!active)return;const leave=(event:Event)=>{event.preventDefault();(event as CustomEvent<{messages?:string[]}>).detail?.messages?.push(message);};const unload=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('jinam:before-navigation',leave);window.addEventListener('beforeunload',unload);return()=>{window.removeEventListener('jinam:before-navigation',leave);window.removeEventListener('beforeunload',unload);};},[dirty,message,active]);
}
type State={current:Module;history:Module[];returns?:Array<(()=>void)|undefined>};
export function moduleNavigation(state:State,action:{type:'open'|'back'|'reset'|'replace';module?:Module;resume?:()=>void}):State{
 if(action.type==='reset')return {current:action.module||'home',history:[]};
 if(action.type==='replace')return {...state,current:action.module||'home'};
 if(action.type==='back')return {current:state.history.at(-1)||'home',history:state.history.slice(0,-1),returns:state.returns?.slice(0,-1)};
 if(!action.module||(!action.resume&&action.module===state.current))return state;
 return {current:action.module,history:[...state.history,state.current],returns:[...(state.returns||[]),action.resume]};
}

export function returnToStandalone(surface?:string){
 if(surface&&history.state?.seikoStandalone!==surface)return false;
 if(!history.state?.seikoStandalone||history.length<2)return false;
 history.back();
 return true;
}

export function useModuleNavigation(){
 const state=useRef<State>({current:'home',history:[]});
 const [module,setCurrent]=useState<Module>('home');
 const move=useCallback((action:Parameters<typeof moduleNavigation>[1])=>{
  state.current=moduleNavigation(state.current,action);
  setCurrent(state.current.current);
 },[]);
 const open=useCallback((module:Module,options?:{preserveDraft?:boolean})=>{
  if(options?.preserveDraft){move({type:'replace',module});return;}
  requestAppNavigation(()=>{
   // Let a library or Billing screen attach its return action to this visit.
   const visit:{resume?:()=>void}={};
   window.dispatchEvent(new CustomEvent('seiko:leave-surface',{detail:visit}));
   move({type:'open',module,resume:visit.resume});
  });
 },[move]);
 const back=useCallback(()=>requestAppNavigation(()=>{
  const resume=state.current.returns?.at(-1);
  if(!resume&&state.current.history.length<=1&&returnToStandalone())return;
  move({type:'back'});
  resume?.();
 }),[move]);
 const reset=useCallback(()=>move({type:'reset'}),[move]);
 return {module,setModule:open,back,reset,restore:(module:Module)=>move({type:'replace',module}),backLabel:'Back'};
}
