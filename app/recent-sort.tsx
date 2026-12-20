"use client";
import {useState} from "react";
import "./recent-sort.css";

export {recentFirst} from "./lib/recent-sort";

export function useRecentSort(list:string,onChange?:()=>void){
  const [recent,setRecent]=useState(true);
  const title=recent?"Turn off last updated first":"Last updated first";
  const sortControl=<button type="button" className="recentSortControl" aria-label={list+": Last updated first"} title={title}
    aria-pressed={recent} onClick={()=>{setRecent(value=>!value);onChange?.();}}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 5h13M3 11h9M3 17h5M18 9v11m-4-4 4 4 4-4"/>
    </svg>
  </button>;
  return {recent,sortControl};
}
