const uiLabel=require("./ui-label.cjs");
const assert=require('node:assert/strict');
module.exports=async({page,seed,navigate,order,sqlite,billing,base})=>{
 const o=structuredClone(order);o.orderId='invoice-brief-fixture';o.details.orderNo='BRIEF-001';o.details.clientName='Example Uniform Client';o.details.contactPerson='Invoice Search Contact';o.details.contactNumber='+91 98765 43210';o.fields.push({id:'group',name:'Department',type:'text',required:false});o.records[0].values['field:group']='Stores';o.commerce={people:{},deliveries:[],issues:[],rules:[{id:'brief-package',name:'Agreed clothing package',mode:'package',rate:800,taxRate:0,hsnSac:'',fieldId:'',match:'',contents:[{productId:'vest',quantity:2}]}]};o.products.push({...structuredClone(o.products[0]),id:'female-variant',name:'Kurti',defaultQuantity:0});o.commerce.rules[0].contents[0].alternatives=['female-variant'];await seed(o);

 // Billing has cached quantities. A second device saves two rates before source selection.
 const school=structuredClone(order);school.orderId='school-refresh';school.details.orderNo='SCHOOL-095';
 school.products[0].name='T Shirt';school.products.push({...school.products[0],id:'track',name:'Track Pant'});
 school.records=Array.from({length:95},(_,i)=>({recordId:'row-'+i,personId:'student-'+i,values:{'field:name':'Test '+i,'product:vest:qty':1,'product:track:qty':1}}));
 await seed(school);
 await navigate('Orders');await page.locator('.orderRow').filter({hasText:'BRIEF-001'}).waitFor();
 const setupRow=page.locator('.orderRow').filter({hasText:'BRIEF-001'});await setupRow.locator('summary[aria-label="Actions for BRIEF-001" i]').click();await setupRow.locator('.orderMenuSection > summary').filter({hasText:'Manage Order'}).click();await setupRow.getByRole('button',{name:uiLabel('Edit Order', true),exact:true}).click();
await require('./setup-dialog.cjs')(page,'Pricing'); await page.locator('.priceRuleSummary').click();const packageCard=page.locator('.priceRuleCard[open]');assert.equal(await packageCard.getByRole('checkbox',{name:uiLabel('Kurti', true),exact:true}).isChecked(),true,'saved female alternative is visibly selected');assert.match(await packageCard.innerText(),/Instead of Vest/i);
 await packageCard.getByRole('checkbox',{name:uiLabel('Kurti', true),exact:true}).uncheck();await packageCard.getByText(uiLabel('Alternative garments for Vest', true),{exact:true}).click();await packageCard.getByRole('checkbox',{name:uiLabel('Use Kurti instead of Vest', true),exact:true}).check();assert.equal(await packageCard.getByRole('checkbox',{name:uiLabel('Kurti', true),exact:true}).isChecked(),true);await require('./setup-dialog.cjs')(page);await page.locator('.orderSetup').getByRole('button',{name:uiLabel('Save Changes', true),exact:true}).first().click();await page.locator('.orderSetup').waitFor({state:'detached'});await require('./click-back.cjs')(page.locator('.orderDetailPage').getByRole('button',{name:uiLabel('Back',true),exact:true}));await page.getByRole('heading',{name:uiLabel('Orders', true),exact:true}).waitFor();
 const updated=JSON.parse(sqlite.prepare("SELECT document_json FROM erp_orders WHERE id=?").get(o.orderId).document_json);assert.equal(updated.commerce.rules[0].contents.length,1);assert.deepEqual(updated.commerce.rules[0].contents[0].alternatives,['female-variant']);
 const receive=async(id,amount,orderId="")=>{const response=await billing.POST(new Request(base+'/api/erp/billing',{method:'POST',body:JSON.stringify({operation:'payment',payment:{id,invoiceId:"",orderId,clientName:"Existing Quick Payer",clientPhone:"9999999999",amount,date:"2026-10-01",mode:"Cash",reference:id,notes:""}})}));const result=await response.json();assert.equal(response.status,200,JSON.stringify(result));return result.payments.find(payment=>payment.id===id);};
 await navigate('Billing');
 const recentButton=page.getByRole('button',{name:'Sort Billing'});
 await recentButton.click();
 const latest=page.getByRole('button',{name:/Last updated first/i});
 assert.equal(await latest.getAttribute('aria-pressed'),'true');
 await page.getByRole('button',{name:/Amount · highest/}).click();
 await recentButton.click();
 assert.equal(await latest.getAttribute('aria-pressed'),'false');
 await latest.click();
 await page.locator('.billingCreateMenu>button.primary').click();
 await page.waitForFunction(()=>!document.querySelector('.billingCreatePanel button')?.disabled);
 // Record the advance after Billing has loaded to test stale ledgers.

 school.commerce={people:{},issues:[],deliveries:[],rules:school.products.map((p,i)=>({id:'rule-'+i,name:p.name,mode:'product',rate:i?210:150,taxRate:0,hsnSac:'',fieldId:'',match:'',contents:[{productId:p.id,quantity:1}]}))};
 sqlite.prepare("UPDATE erp_orders SET document_json=?,version=version+1 WHERE id=?").run(JSON.stringify(school),school.orderId);
 await receive('school-advance',34200,school.orderId);
 const advance=await receive('brief-order-advance',100,o.orderId),quick=await receive('brief-quick-receipt',25);
 await page.getByRole('button',{name:uiLabel('+ Invoice', true),exact:true}).click();
 const form=page.getByRole('dialog',{name:uiLabel('New invoice', true),exact:true});
 await require('./select-bill-source.cjs')(page,form,school.orderId);
 await form.locator('.invoiceReceiptSummary').filter({hasText:"34,200.00 applied"}).waitFor({timeout:10000});
 const rows=form.locator('.billingLine');
 assert.deepEqual(await rows.getByLabel(uiLabel('Rate ₹',true),{exact:true}).evaluateAll(inputs=>inputs.map(i=>i.value)),['150','210']);
 assert.deepEqual(await rows.getByLabel(uiLabel('Quantity',true),{exact:true}).evaluateAll(inputs=>inputs.map(i=>i.value)),['95','95']);
 await require('./select-bill-source.cjs')(page,form,o.orderId);
 const previewFrame=form.frameLocator('iframe');await previewFrame.locator('.copy').first().waitFor();
 const draftStyle=await previewFrame.locator('.copy').first().evaluate(e=>{const h=e.querySelector('header'),th=e.querySelector('thead th');return {page:e.getBoundingClientRect().width,header:h.getBoundingClientRect().width,background:getComputedStyle(th).backgroundColor,color:getComputedStyle(th).color};});
 assert.ok(Math.abs(draftStyle.page-draftStyle.header)<2,'yellow document header fills page without white side strips');assert.equal(draftStyle.background,'rgb(255, 255, 255)');assert.equal(draftStyle.color,'rgb(23, 26, 25)');
 await form.getByRole('button',{name:'Search Bill Source',exact:true}).click();
 const sourceSearch=page.getByRole('dialog',{name:'Find Bill Source',exact:true});
 assert.equal(await form.getByRole('combobox',{name:/Bill source/i}).count(),0);
 const sourceBox=await sourceSearch.boundingBox(),sourceViewport=page.viewportSize();assert.ok(Math.abs(sourceBox.x+sourceBox.width/2-sourceViewport.width/2)<2);assert.ok(Math.abs(sourceBox.y+sourceBox.height/2-sourceViewport.height/2)<2);
 for(const query of [advance.receiptNumber,'BRIEF-001','Example Uniform Client','Invoice Search Contact','9876543210']){
  await sourceSearch.getByRole('searchbox',{name:'Search Orders',exact:true}).fill(query);
  assert.match(await sourceSearch.locator('.billSourceResults').innerText(),/BRIEF-001/);
 }
 await sourceSearch.getByRole('button').filter({hasText:'BRIEF-001'}).click();
 assert.equal(await form.getByRole('button',{name:'Search Bill Source',exact:true}).getAttribute('data-order-id'),o.orderId);
 assert.match(await form.locator('.billingLine').first().getByLabel(uiLabel('Item / Service', true),{exact:true}).inputValue(),/Agreed clothing package/i);assert.equal(await form.locator('.billingLine').first().getByLabel(uiLabel('Rate ₹', true),{exact:true}).inputValue(),'800');assert.equal(await form.locator('.billingLine').first().getByLabel(uiLabel('Quantity', true),{exact:true}).inputValue(),'1');
 const summary=form.locator('.invoiceReceiptSummary');
 assert.ok((await summary.innerText()).includes(advance.receiptNumber));
 assert.match(await summary.innerText(),/100.00 applied/);
 await summary.getByRole('button',{name:'Review Receipts'}).click();assert.match(await form.locator('.billingOrderReceiptList').innerText(),new RegExp(advance.receiptNumber));await form.getByRole('checkbox',{name:new RegExp(quick.receiptNumber)}).check();await page.waitForFunction(()=>{const frame=document.querySelector('.billingLivePreview iframe');return frame?.contentDocument?.querySelector('.totals')?.textContent.includes('675.00');});
 for(const width of [390,1366]){await page.setViewportSize({width,height:1000});const receipts=form.locator('.billingReceiptChoices');await receipts.scrollIntoViewIfNeeded();assert.ok((await receipts.boundingBox()).width<=width);assert.equal(sqlite.prepare("SELECT invoice_id FROM seiko_billing_payments WHERE id=?").get(quick.id).invoice_id,"");}await page.setViewportSize({width:1366,height:1000});
 assert.equal(await form.getByRole('region',{name:uiLabel('Order brief',true),exact:true}).count(),0);
 assert.equal(await form.getByLabel(uiLabel('Saved Client',true),{exact:true}).count(),0);
 assert.equal(await form.getByRole('button',{name:uiLabel('Open Order Pricing & Billing Review',true),exact:true}).count(),0);
 for (const text of ['Product Counts, Sizes & Specifications','Add Calculated Lines to This Draft','Calculate Prices for','Group by']) {
  assert.equal(await form.getByText(uiLabel(text,true),{exact:true}).count(),0);
 }
 const settings=form.locator('.billingInvoiceSettings');
 assert.equal(await settings.evaluate(el=>el.open),false);
 assert.equal(await form.locator('.billingItems').evaluate(el=>Boolean(el.compareDocumentPosition(el.closest('form').querySelector('.billingInvoiceSettings')) & Node.DOCUMENT_POSITION_FOLLOWING)),true);
 await settings.locator('summary').click();
 assert.equal(await settings.getByRole('region',{name:'Signature and terms'}).isVisible(),true);
 assert.equal(await settings.locator('details').count(),0);
 await settings.locator('summary').click();

 const description=form.getByLabel(uiLabel('Description (optional)',true),{exact:true});
 await description.fill('Two complete sets');
 await form.frameLocator('iframe').getByText('Two complete sets',{exact:true}).first().waitFor();
 for(const width of [1366,768,390,360]){
  await page.setViewportSize({width,height:850});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await form.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
 }
 await form.getByRole('button',{name:'Search Bill Source',exact:true}).click();await sourceSearch.getByRole('button',{name:'Standalone Bill · No Order',exact:true}).click();const sourceDiscard=page.getByRole('dialog',{name:'Confirm Action',exact:true});await sourceDiscard.waitFor();await sourceDiscard.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await form.getByRole('button',{name:'Search Bill Source',exact:true}).getAttribute('data-order-id'),o.orderId);assert.equal(await description.inputValue(),'Two complete sets');
 await form.getByRole('button',{name:uiLabel('Cancel',true),exact:true}).click();const discard=page.getByRole('dialog',{name:'Confirm Action',exact:true});await discard.waitFor();await discard.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await description.inputValue(),'Two complete sets');await form.getByRole('button',{name:uiLabel('Cancel',true),exact:true}).click();await discard.getByRole('button',{name:'Continue',exact:true}).click();
 await navigate('Orders');const issuingRow=page.locator('.orderRow').filter({hasText:'BRIEF-001'});await issuingRow.locator('summary[aria-label="Actions for BRIEF-001" i]').click();await issuingRow.locator('.orderMenuSection > summary').filter({hasText:'Billing & Documents'}).click();await issuingRow.getByRole('button',{name:uiLabel('Create invoice', true),exact:true}).click();
 const issuing=page.getByRole('dialog',{name:uiLabel('New invoice', true),exact:true});await require('./select-bill-source.cjs')(page,issuing,o.orderId);await issuing.locator('summary').filter({hasText:/^Notes$/}).click();await issuing.getByLabel(uiLabel('Notes', true),{exact:true}).fill('Preserve invoice draft details');await issuing.locator('summary').filter({hasText:/^Payments & Receipts$/}).click();await issuing.getByRole('checkbox',{name:new RegExp(quick.receiptNumber)}).check();
 await issuing.locator('.billingLine').first().getByLabel(uiLabel('Rate ₹', true),{exact:true}).fill('1');await issuing.getByRole('button',{name:uiLabel('Issue Invoice', true),exact:true}).click();await issuing.getByRole('alert').filter({hasText:'differ from the agreed order prices'}).waitFor();assert.equal(await issuing.getByLabel(uiLabel('Notes', true),{exact:true}).inputValue(),'Preserve invoice draft details');
 await issuing.locator('.billingLine').first().getByLabel(uiLabel('Item / Service', true),{exact:true}).fill('Custom class grouping');
 await issuing.getByRole('button',{name:uiLabel('Save Draft',true),exact:true}).click();
 await issuing.getByText(/Invoice draft saved in this browser/).waitFor();
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM seiko_billing_documents WHERE json_extract(data,'$.orderId')=?").get(o.orderId).n,0);
 await issuing.getByRole('button',{name:uiLabel('Cancel',true),exact:true}).click();if(await page.locator('.appConfirmation').count())await page.locator('.appConfirmation').getByRole('button',{name:'Continue',exact:true}).click();
 await navigate('Billing');const draftRow=page.locator('.billingDraftRow').filter({hasText:'Example Uniform Client'});await draftRow.waitFor();assert.match(await draftRow.innerText(),/This browser/);
 await page.locator('.billingCreateMenu>button.primary').click();
 await page.getByRole('button',{name:uiLabel('+ Invoice',true),exact:true}).click();
 await require('./select-bill-source.cjs')(page,form,o.orderId);
 assert.match(await form.locator('.billingLine').first().getByLabel(uiLabel('Item / Service',true),{exact:true}).inputValue(),/Agreed clothing package/i);
 await form.getByRole('button',{name:uiLabel('Cancel',true),exact:true}).click();
 await draftRow.getByRole('button',{name:'Resume Draft',exact:true}).click();
 assert.equal(await issuing.locator('.billingLine').first().getByLabel(uiLabel('Item / Service',true),{exact:true}).inputValue(),'Custom class grouping');
 assert.equal(await issuing.locator('.billingLine').first().getByLabel(uiLabel('Rate ₹',true),{exact:true}).inputValue(),'1');
 await issuing.locator('.billingLine').first().getByLabel(uiLabel('Rate ₹', true),{exact:true}).fill('800');await issuing.getByRole('button',{name:uiLabel('Issue Invoice', true),exact:true}).click();await issuing.waitFor({state:'hidden'});await page.getByRole('dialog').getByRole('button',{name:uiLabel('Close', true),exact:true}).click();
 const saved=JSON.parse(sqlite.prepare("SELECT data FROM seiko_billing_documents WHERE json_extract(data,'$.orderId')=?").get(o.orderId).data);assert.equal(saved.notes,'Preserve invoice draft details');assert.equal(saved.pricingSnapshot.units.length,1);assert.equal(saved.lines[0].description,'Custom class grouping');assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM seiko_billing_documents WHERE json_extract(data,'$.orderId')=?").get(o.orderId).n,1);
 await navigate('Orders');const row=page.locator('.orderRow').filter({hasText:'BRIEF-001'});await row.locator('summary[aria-label="Actions for BRIEF-001" i]').click();await row.locator('.orderMenuSection>summary').filter({hasText:'Order Actions'}).click();await row.getByRole('button',{name:uiLabel('Alterations & Issues', true),exact:true}).click();const service=page.locator('.servicePage');await require('./open-order-action.cjs')(page,'billing');await service.getByRole('button',{name:uiLabel('Review current differences', true),exact:true}).click();await service.getByText(uiLabel('Agreed pricing breakdown · amounts before tax', true),{exact:true}).waitFor();assert.match(await service.locator('.orderBriefTable').innerText(),/Agreed clothing package/i);assert.match(await service.locator('.orderBriefTable').innerText(),/800.00/);

 const many=structuredClone(o);many.orderId='billing-record-list';many.details.orderNo='GROUPS-033';many.records=Array.from({length:33},(_,i)=>({recordId:'group-'+i,personId:'REF-'+i,values:{'field:name':'','field:group':'Batch '+(i+1),'product:vest:qty':2}}));await seed(many);await page.reload();await navigate('Orders');const manyRow=page.locator('.orderRow').filter({hasText:'GROUPS-033'});await manyRow.locator('summary[aria-label="Actions for GROUPS-033" i]').click();await manyRow.locator('.orderMenuSection>summary').filter({hasText:'Order Actions'}).click();await manyRow.getByRole('button',{name:uiLabel('Alterations & Issues', true),exact:true}).click();await require('./open-order-action.cjs')(page,'billing');await service.getByRole('button',{name:uiLabel('Review current differences', true),exact:true}).click();await service.getByText(uiLabel('Billing records', true),{exact:true}).click();const records=service.locator('details.billingRecords').filter({has:page.getByText(uiLabel('Billing records', true),{exact:true})});assert.equal(await records.locator('tbody tr').count(),10);assert.match(await records.innerText(),/Page 1 of 4/i);assert.equal(await service.getByText(uiLabel('People / items behind the calculation', true),{exact:true}).count(),0);await records.getByRole('button',{name:uiLabel('Next records', true),exact:true}).click();assert.match(await records.innerText(),/Batch 11/);await records.getByRole('textbox',{name:uiLabel('Billing records search', true),exact:true}).fill('Batch 23');assert.equal(await records.locator('tbody tr').count(),1);assert.match(await records.innerText(),/Batch 23/);assert.equal(await records.locator('.billingRecordsPages').count(),0,'single-page results do not show redundant pagination buttons');for(const width of [360,390,768,1366]){await page.setViewportSize({width,height:850});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}assert.equal(await service.locator('[aria-label="Billing changes" i] tbody tr').count(),10,'proposed changes are also bounded');if(process.env.BILLING_RECORD_SCREENSHOTS){const fs=require('node:fs');fs.mkdirSync(process.env.BILLING_RECORD_SCREENSHOTS,{recursive:true});await records.getByRole('textbox',{name:uiLabel('Billing records search', true),exact:true}).fill('');for(const width of [1366,390]){await page.setViewportSize({width,height:900});await records.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.BILLING_RECORD_SCREENSHOTS+'/billing-records-'+width+'.png'});}}
 const gap=structuredClone(o);gap.orderId='quotation-pricing-gap';gap.details.orderNo='PRICING-GAP';gap.records[0].values['product:vest:qty']=3;await seed(gap);await page.locator('.orderActionDialog').getByRole('button',{name:uiLabel('Close',true),exact:true}).click();await navigate('Billing');
 await page.locator('.billingCreateMenu>button.primary').click();await page.getByRole('button',{name:uiLabel('+ Quotation',true),exact:true}).click();
 const quoteForm=page.getByRole('dialog',{name:uiLabel('New quotation',true),exact:true});await require('./select-bill-source.cjs')(page,quoteForm,gap.orderId);
 await quoteForm.getByRole('button',{name:uiLabel('Save and Print',true),exact:true}).click();await quoteForm.getByRole('alert').filter({hasText:'Resolve garment quantities without complete pricing'}).waitFor();
 assert.equal(sqlite.prepare("SELECT count(*) n FROM seiko_billing_documents WHERE json_extract(data,'$.orderId')=?").get(gap.orderId).n,0);
 await quoteForm.getByRole('button',{name:uiLabel('Cancel',true),exact:true}).click();if(await page.locator('.appConfirmation').count())await page.locator('.appConfirmation').getByRole('button',{name:'Continue',exact:true}).click();
 const missed=await receive('brief-missed-receipt',50);
 const synced=page.waitForResponse(r=>r.url().endsWith('/api/erp/billing')&&r.request().postDataJSON()?.operation==='list');
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await synced;const billingSurface=page.getByRole('region',{name:uiLabel('SEIKO billing',true),exact:true});assert.equal(await billingSurface.getByRole('button',{name:'Refresh',exact:true}).count(),0);await billingSurface.getByRole('button',{name:/Open .* for Example Uniform Client/i}).click();let issuedPreview=page.getByRole('dialog').filter({has:page.locator('iframe[title="Billing print preview" i]')});await issuedPreview.locator('.documentMore>summary').first().click();await issuedPreview.getByRole('button',{name:uiLabel('Amend Document',true),exact:true}).click();const amend=page.getByRole('dialog',{name:/^Amend invoice$/i});await amend.locator('summary').filter({hasText:/^Payments & Receipts$/}).click();await amend.getByRole('button',{name:'Associate Existing Payment',exact:true}).click();const paymentPicker=page.getByRole('dialog',{name:'Associate Existing Payment',exact:true});for(const width of [390,1366]){await page.setViewportSize({width,height:1000});const box=await paymentPicker.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1);}await paymentPicker.getByRole('searchbox',{name:'Find Receipt',exact:true}).fill(missed.receiptNumber);await paymentPicker.getByRole('button',{name:new RegExp(missed.receiptNumber)}).click();await paymentPicker.waitFor({state:'hidden'});await page.waitForFunction(()=>document.querySelector('.billingLivePreview iframe')?.contentDocument?.querySelector('.totals')?.textContent.includes('625.00'));assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM seiko_billing_documents WHERE json_extract(data,'$.orderId')=?").get(o.orderId).n,1);assert.equal(JSON.parse(sqlite.prepare("SELECT data FROM seiko_billing_payments WHERE id=?").get(missed.id).data).receiptNumber,missed.receiptNumber);await amend.getByRole('button',{name:uiLabel('Cancel',true),exact:true}).click();
 const linked=JSON.parse(sqlite.prepare("SELECT data FROM seiko_billing_payments WHERE id=?").get(quick.id).data);assert.equal(linked.orderId,o.orderId);assert.equal(linked.receiptNumber,quick.receiptNumber);assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM seiko_billing_payments").get().n,4,"Four test receipts, no duplicates");
 console.log('PASS: latest order prices populate both 95-piece rows, advance applies in preview, new invoices keep saved drafts separate, invoice brief preserves partial rows and notes, adds calculated lines once, supports responsive grouping and blocks order quotations with uncovered garment quantities.');
};
