import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function runtime(file='app/lib/document-outbox.ts'){
 const values=new Map(),events=[];let failStorage=false,fetcher=async()=>Response.json({ok:false},{status:503});
 const exports={};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,crypto,Date,Event,CustomEvent,AbortSignal,setTimeout,Response,TextEncoder,Uint8Array,navigator:{onLine:true},localStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>{if(failStorage)throw Error('Full');values.set(k,v);}},window:{dispatchEvent:e=>events.push(e)},fetch:(...args)=>fetcher(...args),require:()=>({documentActor:()=> 'owner@example.invalid'})});
 return {api:exports,values,events,fetch:f=>fetcher=f,storageFail:v=>failStorage=v};
}
const draft={id:'draft-one',businessId:'seiko',kind:'production',title:'Cutting sheet',html:'<p>Exact saved copy</p>',body:{businessId:'seiko',operation:'save',handoff:{id:'draft-one'}}};
test('offline documents retain exact content and actor, and retry without creating a second document ID',async()=>{
 const r=runtime();r.api.setDocumentActor('owner@example.invalid');const saved=r.api.retainPendingDocument(draft);
 await r.api.syncPendingDocuments();assert.equal(r.api.pendingDocuments().length,1);assert.equal(r.api.pendingDocuments()[0].html,draft.html);assert.equal(saved.actor,'owner@example.invalid');
 let sent;r.fetch(async(_url,options)=>{sent=JSON.parse(options.body);return Response.json({ok:true});});await r.api.syncPendingDocuments();assert.equal(sent.handoff.id,draft.id);assert.equal(sent.requestedBy,'owner@example.invalid');assert.equal(r.api.pendingDocuments().length,0);
});
test('an acknowledgement cannot discard a newer edit queued while saving',async()=>{
 const r=runtime();r.api.setDocumentActor('owner@example.invalid');r.api.retainPendingDocument(draft);let finish;
 r.fetch(()=>new Promise(resolve=>finish=resolve));const saving=r.api.syncPendingDocuments();r.api.retainPendingDocument({...draft,html:'Newer edited copy'});finish(Response.json({ok:true}));await saving;
 assert.equal(r.api.pendingDocuments().length,1);assert.equal(r.api.pendingDocuments()[0].html,'Newer edited copy');
});
test('pending documents remain scoped to their original signed-in user and storage failure remains visible',async()=>{
 const r=runtime();r.api.setDocumentActor('owner@example.invalid');r.storageFail(true);r.api.retainPendingDocument(draft);assert.equal(r.api.documentOutboxIsVolatile(),true);r.api.setDocumentActor('other@example.invalid');let calls=0;r.fetch(async()=>{calls++;return Response.json({ok:true});});await r.api.syncPendingDocuments();assert.equal(calls,0);assert.equal(r.api.pendingDocuments().length,1);
});
test('output logging completes locally without waiting for a network response, then retries the same event',async()=>{
 const r=runtime('app/lib/output-activity.ts');let finish,sent;r.fetch((_url,options)=>{sent=JSON.parse(options.body);return new Promise(resolve=>finish=resolve);});
 await r.api.recordOutput({businessId:'seiko',kind:'production',id:'draft-one'},'print-requested','Exact print copy');assert.equal(r.api.pendingOutputCount(),1);const eventId=sent.eventId;finish(Response.json({ok:false},{status:503}));await new Promise(resolve=>setTimeout(resolve,0));
 r.fetch(async(_url,options)=>{assert.equal(JSON.parse(options.body).eventId,eventId);return Response.json({ok:true});});await r.api.flushOutputActivity();assert.equal(r.api.pendingOutputCount(),0);
});
test('invoice receipt associations survive interrupted linking and replay the same saved references',async()=>{
 const r=runtime();r.api.setDocumentActor('owner@example.invalid');const document={id:'invoice-stable',orderId:'school',receiptLinks:[{id:'receipt-one',expectedRevision:0},{id:'receipt-two',expectedRevision:0}]};r.api.retainPendingDocument({id:document.id,businessId:'seiko',kind:'billing',title:'Invoice',html:'<p>Retained invoice</p>',body:{operation:'create',document}});const sent=[];let conflict=true;
 r.fetch(async(_url,options)=>{const body=JSON.parse(options.body);sent.push(body);return body.operation==='link_payment'&&body.id==='receipt-two'&&conflict?Response.json({ok:false,message:'Receipt changed'},{status:409}):Response.json({ok:true});});
 await r.api.syncPendingDocuments();assert.equal(r.api.pendingDocuments().length,1);assert.equal(r.api.pendingDocuments()[0].problem,'Receipt changed');conflict=false;r.api.retryPendingDocument(document.id,'seiko');await new Promise(resolve=>setTimeout(resolve,20));assert.equal(r.api.pendingDocuments().length,0);assert.ok(sent.filter(body=>body.operation==='create').every(body=>body.document.id===document.id));assert.equal(sent.some(body=>body.operation==='payment'),false,'linking never collects a second payment');assert.ok(sent.filter(body=>body.operation==='link_payment').every(body=>body.orderId==='school'&&body.requestedBy==='owner@example.invalid'));
});
test('standalone invoice receipt association uses the invoice target and original revision',async()=>{const r=runtime();r.api.setDocumentActor('owner@example.invalid');let command;r.fetch(async(_url,options)=>{command=JSON.parse(options.body);return Response.json({ok:true});});await r.api.linkInvoiceReceipts({id:'standalone-invoice',orderId:'',receiptLinks:[{id:'prior-quick-receipt',expectedRevision:3,expectedUpdatedAt:'saved-revision'}]});assert.equal(command.invoiceId,'standalone-invoice');assert.equal(command.orderId,undefined);assert.equal(command.expectedRevision,3);assert.equal(command.expectedUpdatedAt,'saved-revision');assert.equal(command.operation,'link_payment');});
