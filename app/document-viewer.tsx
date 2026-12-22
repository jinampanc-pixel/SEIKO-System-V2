"use client";
import "./order-menu-rows.css";
import { DismissibleMessage } from "./dismissible-message";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { readyDocument } from "./lib/document-pdf";
import { billingLayoutStatus, type BillingCopies } from "./lib/seiko-billing-print";
import "./document-viewer.css";
import {useDocumentSaveChoice} from "./document-save-choice";
import {queueSavedOutput,savedOutputExists} from "./lib/output-activity";
import { ActionMenu } from "./action-menu";
import { OutputRecordMenu } from "./output-record-menu";
import "./outputs/outputs.css";
import { recordOutput, pendingOutputCount, type OutputContext, type OutputAction } from "./lib/output-activity";

export function DocumentViewer({ html, title, filename, heading, copies, beforeOutput, activity, controls, actions, documentName, skipSaveChoice = false, outputDisabled = false, previewOnly = false, compactActions = false, saveInApp, findDuplicate }: {
  actions?: ReactNode; documentName?: string; skipSaveChoice?: boolean;
  saveInApp?:()=>Promise<unknown>; findDuplicate?:()=>Promise<string|undefined>;
  heading?:ReactNode; compactActions?:boolean;
  previewOnly?: boolean; controls?: ReactNode; activity?: OutputContext; html: string; title: string; filename: string; outputDisabled?: boolean;
  copies?: BillingCopies; beforeOutput?: () => Promise<unknown>;
}) {
  const {askSaveChoice,saveChoiceDialog}=useDocumentSaveChoice();
  const [syncPending,setSyncPending]=useState(0);
  useEffect(()=>{const update=()=>setSyncPending(activity?pendingOutputCount(activity):0);update();window.addEventListener("jinam:output-list-updated",update);return()=>window.removeEventListener("jinam:output-list-updated",update);},[activity?.businessId,activity?.kind,activity?.id]);
  const billing=html.includes("data-billing-paper=");
  const production=html.includes("data-production-document")&&html.includes("productionCuttingGrid");
  const paperViewport=useRef<HTMLDivElement>(null),paperScale=useRef(1);
  const frame = useRef<HTMLIFrameElement>(null);
  const root = useRef<HTMLDivElement>(null), outputKey = useRef<(event:KeyboardEvent)=>void>(()=>{});
  const menuOnly = Boolean(actions);
  const outputHtml=useRef(html),outputContext=useRef(activity);
  useEffect(()=>{outputContext.current=activity;},[activity?.businessId,activity?.kind,activity?.id]);
  const urls = useRef<string[]>([]);
  const pending = useRef(false);
  const [ready, setReady] = useState(false), [busy, setBusy] = useState("");
  const [readyHtml, setReadyHtml] = useState("");
  const loadEpoch = useRef(0);
  const [capturedHtml,setCapturedHtml]=useState(html);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [zoom, setZoom] = useState("fit"), [file, setFile] = useState<File | null>(null);
  const [download, setDownload] = useState("");
  const [layout, setLayout] = useState({ blocked: false, message: "" });
  const clearGestures = useRef<() => void>(() => {});
  useEffect(()=>{outputKey.current=event=>{
    if(!(production||menuOnly||html.includes("data-billing-paper="))||!(event.ctrlKey||event.metaKey)||event.altKey||event.shiftKey||event.key.toLowerCase()!=="p")return;
    const dialog=root.current?.closest('[role="dialog"]');
    const top=Array.from(document.querySelectorAll<HTMLElement>('dialog[open],[role="dialog"]')).filter(element=>element.getClientRects().length).at(-1);
    if(production?!root.current?.getClientRects().length||Boolean(top):!dialog||top!==dialog)return;
    event.preventDefault();event.stopPropagation();
    // printDocument checks pending.current synchronously. React may still show
    // the previous print as busy when the next keyboard event arrives.
    if(ready&&readyHtml===html&&!outputDisabled)void printDocument();
  };});
  useEffect(()=>{const key=(event:KeyboardEvent)=>outputKey.current(event);window.addEventListener("keydown",key,true);return()=>window.removeEventListener("keydown",key,true);},[]);
  useEffect(() => () => clearGestures.current(), []);
  const scale = useCallback(() => {
    const f = frame.current, doc = f?.contentDocument;
    if (!f || !doc?.body) return;
    if(production){
      const viewport=paperViewport.current,stage=f.parentElement;
      const pages=doc.querySelectorAll<HTMLElement>('[data-production-page]');
      if(!viewport||!stage||!pages.length)return;
      const page=pages[0].getBoundingClientRect();
      if(!page.width||!page.height)return;
      // Scale only the preview frame. Layout, printing and PDF keep A4 coordinates.
      const width=Math.ceil(page.width),height=Math.ceil(page.height);
      const fit=Math.min((viewport.clientWidth-16)/width,(viewport.clientHeight-16)/height);
      const factor=zoom==="fit"?Math.max(.05,fit):Number(zoom);
      const previous=paperScale.current;
      const y=viewport.scrollTop/previous,x=viewport.scrollLeft/previous;
      paperScale.current=factor;
      if(!doc.querySelector('[data-page-gaps]')){
        const style=doc.createElement("style");
        style.dataset.pageGaps="";style.media="screen";
        style.textContent="html{overflow:hidden}body{background:#e7e9e5}.productionPage+.productionPage{margin-top:24px}";
        doc.head.append(style);
      }
      const total=Math.ceil(page.height*pages.length+24*(pages.length-1));
      f.style.width=width+"px";f.style.height=total+"px";
      f.style.transform="scale("+factor+")";
      stage.style.width=width*factor+"px";stage.style.height=total*factor+"px";
      viewport.scrollTop=y*factor;viewport.scrollLeft=x*factor;
      return;
    }
    doc.body.style.zoom = "1";
    if(billing){
      const viewport=paperViewport.current,stage=f.parentElement;
      if(!viewport||!stage||!viewport.clientWidth||!viewport.clientHeight)return;
      const pages=Array.from(doc.body.children).filter((node):node is HTMLElement=>node.matches(".billingPrintSheet,.billingPhysicalPage,.copy"));
      if(!pages.length)return;
      const width=Math.ceil(pages[0].getBoundingClientRect().width);
      const height=Math.ceil(pages[0].getBoundingClientRect().height);
      if(!width||!height)return;
      const total=Math.ceil(Math.max(...pages.map(page=>page.getBoundingClientRect().bottom)));
      const factor=zoom==="fit"?Math.max(.05,Math.min(1,(viewport.clientWidth-8)/width,(viewport.clientHeight-8)/height)):Number(zoom);
      const prev=paperScale.current;
      const x=viewport.scrollLeft/prev,y=viewport.scrollTop/prev;
      paperScale.current=factor;
      f.style.height=total+"px";
      f.style.transform="scale("+factor+")";
      stage.style.width=width*factor+"px";stage.style.height=total*factor+"px";
      viewport.scrollLeft=x*factor;viewport.scrollTop=y*factor;
      return;
    }
    doc.body.style.zoom = "1";
    const width = Math.max(794, doc.body.scrollWidth);
    const availableWidth = Math.min(f.clientWidth, doc.documentElement.clientWidth || f.clientWidth);
    doc.body.style.zoom = String(zoom === "fit" ? Math.min(1, (availableWidth - 2) / width) : Number(zoom));
  }, [zoom,production,billing]);
  useEffect(()=>{
    const viewport=paperViewport.current;
    const resize=()=>{
      if(viewport)viewport.style.setProperty("--paper-top",Math.max(0,viewport.getBoundingClientRect().top+window.scrollY)+"px");
      scale();
    };
    resize();
    const observer=new ResizeObserver(resize);
    if(viewport){
      observer.observe(viewport);
      const toolbar=viewport.parentElement?.querySelector(".documentViewerActions");
      if(toolbar)observer.observe(toolbar);
      window.addEventListener("resize",resize);
    }else if(frame.current)observer.observe(frame.current);
    return ()=>{observer.disconnect();window.removeEventListener("resize",resize);};
  },[scale]);
  useEffect(() => () => { for (const url of urls.current) URL.revokeObjectURL(url); }, []);
  useEffect(() => { queueMicrotask(() => { setFile(null); setDownload(""); setNotice(""); }); }, [html, copies, filename]);
  async function load() {
    const epoch = ++loadEpoch.current, loadingFrame = frame.current, loadingDoc = loadingFrame?.contentDocument;
    setReady(false); setError("");
    try {
      const loaded = loadingFrame ? await readyDocument(loadingFrame, copies) : null;
      if(epoch!==loadEpoch.current||loadingDoc!==frame.current?.contentDocument)return;
      const status = loaded ? billingLayoutStatus(loaded) : { blocked: false, message: "" };
      setLayout(status);
      scale();
      clearGestures.current();
      const doc = frame.current?.contentDocument;
      if (doc) {
        const currentZoom = () => production||billing?paperScale.current:Number(doc.body.style.zoom) || 1;
        const changeZoom = (value: number) => setZoom(String(Math.max(0.2, Math.min(3, value))));
        const wheel = (event: WheelEvent) => {
          if(!event.ctrlKey&&!event.metaKey)return;
          event.preventDefault();
          changeZoom(currentZoom() * Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.025 : 0.002)));
        };
        let distance = 0, startZoom = 1;
        const separation = (event: TouchEvent) => Math.hypot(event.touches[0].clientX - event.touches[1].clientX, event.touches[0].clientY - event.touches[1].clientY);
        const start = (event: TouchEvent) => { if (event.touches.length === 2) { event.preventDefault(); distance = separation(event); startZoom = currentZoom(); } };
        const move = (event: TouchEvent) => { if (event.touches.length === 2 && distance > 0) { event.preventDefault(); changeZoom(startZoom * separation(event) / distance); } };
        const end = () => { distance = 0; };
        const reset = () => setZoom("fit");
        const key = (event:KeyboardEvent) => outputKey.current(event);
        const viewport=billing?paperViewport.current:null;
        viewport?.addEventListener("wheel",wheel,{passive:false});
        viewport?.addEventListener("touchstart",start,{passive:false});
        viewport?.addEventListener("touchmove",move,{passive:false});
        viewport?.addEventListener("touchend",end);
        viewport?.addEventListener("touchcancel",end);
        viewport?.addEventListener("dblclick",reset);
        doc.addEventListener("wheel", wheel, { passive: false });
        doc.addEventListener("touchstart", start, { passive: false });
        doc.addEventListener("touchmove", move, { passive: false });
        doc.addEventListener("touchend", end);
        doc.addEventListener("touchcancel", end);
        doc.addEventListener("dblclick", reset);
        doc.addEventListener("keydown", key, true);
        clearGestures.current = () => {
          viewport?.removeEventListener("wheel",wheel);
          viewport?.removeEventListener("touchstart",start);
          viewport?.removeEventListener("touchmove",move);
          viewport?.removeEventListener("touchend",end);
          viewport?.removeEventListener("touchcancel",end);
          viewport?.removeEventListener("dblclick",reset);
          doc.removeEventListener("wheel", wheel); doc.removeEventListener("touchstart", start); doc.removeEventListener("touchmove", move);
          doc.removeEventListener("touchend", end); doc.removeEventListener("touchcancel", end); doc.removeEventListener("dblclick", reset);
          doc.removeEventListener("keydown", key, true);
        };
      }
      setReadyHtml(html);
      setReady(!status.blocked);
    }
    catch (e) { if(epoch===loadEpoch.current&&loadingDoc===frame.current?.contentDocument)setError((e as Error).message); }
  }
  async function track(action: OutputAction) { if (outputContext.current) await recordOutput(outputContext.current, action, outputHtml.current); }
  async function chooseSave(){
    if(skipSaveChoice)return true;
    if(!activity&&!saveInApp)return true;
    const outputName=documentName||filename||title;
    let duplicate:string|undefined;
    try{duplicate=findDuplicate?await findDuplicate():activity&&await savedOutputExists(activity,html)?outputName:undefined;}catch{setNotice('Saved-copy check unavailable. Printing remains available.');}
    const choice=await askSaveChoice(outputName,duplicate);if(choice==='cancel')return false;if(choice==='skip')return true;
    try{const saved=await saveInApp?.();const context=(saved&&typeof saved==='object'&&'businessId' in saved?saved:activity) as OutputContext|undefined;if(context){outputContext.current=context;await queueSavedOutput({...context,title:context.title||outputName},html);}}catch(e){setNotice('Save pending. Continuing with the open copy: '+(e as Error).message);}return true;
  }
  async function downloadPdf() {
    if (pending.current) return;
    pending.current = true; outputHtml.current=html; setCapturedHtml(html); setBusy("download"); setError(""); setNotice("");
    try {
      if(!await chooseSave())return;
      try{await beforeOutput?.();}catch(e){setError("Printing the open copy. Shared verification is unavailable: "+(e as Error).message);}
      let nextFile = file, objectUrl = download;
      if (!nextFile || !objectUrl) {
        const { createDocumentPdf } = await import("./lib/document-pdf");
        const blob = await createDocumentPdf(html, copies);
        objectUrl = URL.createObjectURL(blob); urls.current.push(objectUrl);
        nextFile = new File([blob], filename.replace(/[^a-zA-Z0-9._-]/g, "_") + ".pdf", { type: "application/pdf" });
        await track("pdf-prepared"); setFile(nextFile); setDownload(objectUrl);
      }
      await track("download-requested");
      const link = document.createElement("a"); link.href = objectUrl; link.download = nextFile.name; link.click();
      setNotice("PDF download requested. Check your browser downloads.");
    } catch (e) {
      const message = (e as Error).message;
      setError(/dynamically imported module|Loading chunk|Importing a module script failed/i.test(message)
        ? "The app was updated. Save unfinished work, refresh, then reopen this document and download again." : message);
    } finally { pending.current = false; setBusy(""); }
  }
  async function printDocument() {
    if (pending.current) return;
    pending.current = true; outputHtml.current=html; setCapturedHtml(html); setBusy("print"); setError(""); setNotice("");
    try {
      if(!await chooseSave())return;
      try{await beforeOutput?.();}catch(e){setError("Printing the open copy. Shared verification is unavailable: "+(e as Error).message);}
      const f = frame.current, target = f?.contentWindow;
      if (!f || !target) throw Error("The document is still loading. Try again shortly.");
      const doc = await readyDocument(f, copies);
      await track("print-requested");
      doc.body.style.zoom = "1";
      target.addEventListener("afterprint", scale, { once: true });
      target.focus(); target.print();
      setNotice("Print requested. Choose your printer in the browser dialog.");
    } catch (e) { scale(); setError((e as Error).message); }
    finally { pending.current = false; setBusy(""); }
  }
  async function openDocument() {
    outputHtml.current=html;
    if(!await chooseSave())return;
    const tab = window.open("", "_blank");
    if (!tab) { setError("Allow the document tab to open, then retry."); return; }
    tab.opener = null; tab.document.open(); tab.document.write(html.replace("<head>", '<head><meta name="viewport" content="width=794">')); tab.document.close();
    void (async () => { try { try{await beforeOutput?.();}catch(e){setError("Printing the open copy. Shared verification is unavailable: "+(e as Error).message);} await readyDocument({ contentDocument: tab.document } as HTMLIFrameElement, copies); await track("document-opened"); } catch (e) { setError((e as Error).message); tab.close(); } })();
  }
  async function share() {
    if (!file) return;
    try { await track("share-requested"); await navigator.share({ files: [file], title: filename }); }
    catch (e) { if ((e as Error).name !== "AbortError") setError("Sharing is unavailable here. Use Download PDF."); }
  }
  const previewFrame=<iframe ref={frame} style={(production||billing)&&readyHtml!==(busy?capturedHtml:html)?{visibility:"hidden"}:undefined} title={title} srcDoc={busy?capturedHtml:html} onLoad={() => void load()}/>;
  const outputMenu=menuOnly&&!previewOnly?<ActionMenu label="Document Actions" iconOnly viewport><button type="button" disabled={!ready||readyHtml!==html||Boolean(busy)||outputDisabled} onClick={()=>void printDocument()}>{busy==="print"?"Opening Print…":"Print"}</button><button type="button" disabled={!ready||readyHtml!==html||Boolean(busy)||outputDisabled} onClick={()=>void downloadPdf()}>{busy==="download"?"Downloading PDF…":"Download PDF"}</button>{actions}</ActionMenu>:null;
  return <div ref={root} className="documentViewer" aria-busy={Boolean(busy)}>{saveChoiceDialog}{syncPending>0&&<p role="status">Output record pending sync. Printing and downloads remain available.</p>}
    <div className={`documentViewerActions${menuOnly?" documentViewerHasOutputMenu":""}`}>
      {heading}
      {!previewOnly && !menuOnly && <><button className="primary" type="button" disabled={!ready || readyHtml !== html || Boolean(busy) || outputDisabled} onClick={() => void printDocument()}>{busy === "print" ? "Opening Print…" : "Print"}</button>
      {!production&&<button className="secondary" type="button" disabled={!ready || readyHtml !== html || Boolean(busy) || outputDisabled} onClick={() => void downloadPdf()}>{busy === "download" ? "Downloading PDF…" : "Download PDF"}</button>}</>}
      {controls && <fieldset className="documentOutputControls" disabled={Boolean(busy)}>{controls}</fieldset>}{outputMenu}
      {activity && !outputDisabled && !compactActions && <OutputRecordMenu context={activity} content={html} beforeSave={beforeOutput}/>}
      {!previewOnly && !compactActions && <ActionMenu label="More Options">
        <button className="secondary" type="button" disabled={!ready || Boolean(busy) || outputDisabled} onClick={openDocument}>Open Document In New Tab</button>
        {file && <a className="secondary" href={download} target="_blank" rel="noopener noreferrer">Open downloaded PDF</a>}
        {file && typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] }) && <button className="secondary" type="button" onClick={() => void share()}>Share PDF</button>}
      </ActionMenu>}
    </div>
    {layout.message && <p className="documentContinuationNote" role="status"><span aria-hidden="true">ⓘ</span> {layout.message}</p>}
    {error && <DismissibleMessage role="alert">{error}</DismissibleMessage>}{notice && <DismissibleMessage role="status">{notice}</DismissibleMessage>}
    {production?<div className="productionPaperViewport" ref={paperViewport}><div className="productionPaperStage">{previewFrame}</div></div>:billing?<div className="billingPaperViewport" ref={paperViewport}><div className="billingPaperStage">{previewFrame}</div></div>:previewFrame}
  </div>;
}
