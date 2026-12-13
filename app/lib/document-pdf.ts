import { fitBillingCopies, paginateBillingDocument, type BillingCopies } from "./seiko-billing-print";
export async function readyDocument(frame:HTMLIFrameElement,copies?:BillingCopies){
 const doc=frame.contentDocument;if(!doc||!doc.body?.textContent?.trim())throw Error("Document is not ready. Wait for the preview and try again.");
 await doc.fonts.ready;
 if((doc.body.dataset.billingBrand==="uniforms-v1"||doc.body.dataset.seikoBrand==="uniforms-v1")&&!doc.querySelector('[data-embedded-brand-font]')){
  const response=await fetch('/fonts/seiko-uniforms/DM-Sans.ttf');if(!response.ok)throw Error('The document font could not load. Retry before printing.');
  const bytes=new Uint8Array(await response.arrayBuffer());let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
  const style=doc.createElement('style');style.dataset.embeddedBrandFont='true';style.textContent=`@font-face{font-family:"Seiko Document Sans";src:url("data:font/ttf;base64,${btoa(binary)}") format("truetype");font-weight:100 1000}body{font-family:"Seiko Document Sans",Arial,sans-serif}`;doc.head.append(style);
  await doc.fonts.load('11px "Seiko Document Sans"');await doc.fonts.ready;
 }
 await Promise.all(Array.from(doc.images).map(async image=>{try{if(image.complete&&image.naturalWidth>0)return;if(image.decode)await image.decode();else await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(Error("A document image could not load."));});if(!image.naturalWidth)throw Error("A document image could not load.");}catch(error){if(image.classList.contains('productionProductPhoto')){image.remove();return;}throw error;}}));
 // One available reference photo per specification; absent media reserves no space.
 for(const cell of doc.querySelectorAll('.productionSpecificationHeader th:first-child')){Array.from(cell.querySelectorAll('.productionProductPhoto')).slice(1).forEach(image=>image.remove());if(!cell.textContent?.trim()&&!cell.querySelector('img'))cell.parentElement?.remove();}
 if(doc.querySelector("[data-production-document]")){const {paginateProductionDocument}=await import("./production-document");paginateProductionDocument(doc);}
 if(copies)fitBillingCopies(frame,copies);
 paginateBillingDocument(doc);
 await Promise.all(Array.from(doc.images).map(image=>image.decode()));
 return doc;
}
export async function createDocumentPdf(html:string,copies?:BillingCopies):Promise<Blob>{
 const landscape=/@page\s*\{[^}]*size\s*:\s*A4\s+landscape/i.test(html);
 const a5=/data-billing-paper="a5"/.test(html);
 const pageWidth=landscape?297:210,pageHeightMm=a5?148:landscape?210:297;
 const frame=document.createElement("iframe");frame.title="Preparing PDF";frame.setAttribute("aria-hidden","true");frame.style.cssText=`position:fixed;left:-10000px;top:0;width:${landscape?1123:794}px;height:${landscape?794:1123}px;border:0;pointer-events:none`;
 const loaded=new Promise<void>((resolve,reject)=>{frame.onload=()=>resolve();frame.onerror=()=>reject(Error("PDF preparation failed."));});frame.srcdoc=html;document.body.append(frame);
 try{
 await loaded;
 // Screen preview borders must not spill a thin footer onto another PDF page.
 const exportStyle=frame.contentDocument!.createElement("style");exportStyle.textContent=".copy,.billingPhysicalPage,.billingPrintSheet{outline:0!important}";frame.contentDocument!.head.append(exportStyle);
 const doc=await readyDocument(frame,copies);const [{default:html2canvas},{jsPDF}]=await Promise.all([import("html2canvas"),import("jspdf")]);
 // Native SVG rendering preserves browser text/grid metrics. Embed the actual
 // loaded images first so its isolated foreignObject cannot lose a logo or QR.
 if(doc.body.dataset.billingPaper)for(const image of Array.from(doc.images)){
  const factor=Math.min(8192/Math.max(image.naturalWidth,image.naturalHeight),Math.max(1,image.clientWidth*2/image.naturalWidth,image.clientHeight*2/image.naturalHeight));
  const bitmap=doc.createElement("canvas");bitmap.width=Math.ceil(image.naturalWidth*factor);bitmap.height=Math.ceil(image.naturalHeight*factor);
  try{const context=bitmap.getContext("2d");if(!context)throw Error();context.drawImage(image,0,0,bitmap.width,bitmap.height);image.src=bitmap.toDataURL("image/png");await image.decode();}
  catch{throw Error("A document image could not be embedded in the PDF. Use an uploaded image and retry.");}
 }
 const pdf=new jsPDF({unit:"mm",format:a5?"a5":"a4",orientation:a5||landscape?"landscape":"portrait",compress:true});let count=0;
 const elements=doc.body.dataset.billingPaper?Array.from(doc.body.querySelectorAll<HTMLElement>(":scope > .copy,:scope > .billingPhysicalPage,:scope > .billingPrintSheet")):Array.from(doc.querySelectorAll<HTMLElement>(".copy"));if(!elements.length)elements.push(doc.body);
 for(const element of elements){const rect=element.getBoundingClientRect(),height=Math.ceil(Math.max(element.scrollHeight,rect.height)),width=Math.round(rect.width),pageHeight=width*pageHeightMm/pageWidth;let offset=0;
 while(offset<height-1){let end=Math.min(height,offset+pageHeight);
 // Avoid cutting a row or the closing columns across generated PDF pages.
 if(end<height){const block=Array.from(element.querySelectorAll<HTMLElement>("tr,.closingGrid,.acknowledgement")).map(e=>e.getBoundingClientRect()).find(r=>r.top-rect.top<end&&r.bottom-rect.top>end&&r.height<pageHeight);if(block&&block.top-rect.top>offset+pageHeight*.35)end=block.top-rect.top;}
 if(++count>100)throw Error("This document has more than 100 pages. Print smaller batches.");
 const browserRendering=Boolean(doc.body.dataset.billingPaper);
 const canvas=await html2canvas(element,{scale:1.5,width,height:Math.ceil(end-offset),x:browserRendering?-rect.left:0,y:browserRendering?offset-rect.top:offset,windowWidth:landscape?1123:794,windowHeight:landscape?794:1123,backgroundColor:"#fbf5ed",logging:false,useCORS:true,foreignObjectRendering:browserRendering});
 if(!canvas.width||!canvas.height)throw Error("PDF rendering did not produce a page. Retry from the full document.");
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("PDF rendering is unavailable on this device.");const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;let ink=false;for(let i=0;i<pixels.length;i+=4*31){if(Math.abs(pixels[i]-251)+Math.abs(pixels[i+1]-245)+Math.abs(pixels[i+2]-237)>80){ink=true;break;}}if(!ink)throw Error("A PDF page rendered blank. No file was saved; use the full document to retry.");
 if(count>1)pdf.addPage();pdf.addImage(canvas,"PNG",0,0,pageWidth,(end-offset)*pageWidth/width,undefined,"FAST");canvas.width=0;canvas.height=0;offset=end;
 }
 }
 const blob=pdf.output("blob");if(blob.size<1000)throw Error("The PDF is empty. No file was saved.");return blob;
 }finally{frame.remove();}
}
