const confirmAppDialog=async(page,accept)=>{const dialog=page.getByRole("dialog",{name:"Confirm Action",exact:true});if(await dialog.isVisible())await dialog.getByRole("button",{name:accept?"Continue":"Cancel",exact:true}).click();};
const uiLabel=require("./ui-label.cjs");
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
module.exports=async({page,seed,navigate})=>{
 const colours=[...Array(33).fill('Blue Milange'),...Array(88).fill('Carrot'),...Array(29).fill('Gray'),...Array(59).fill('Maroon')];
 const product=(id,name)=>({id,name,sizeHeader:'Size',quantityMode:'same_for_all',defaultQuantity:1,orderTotal:0,quantityGroupRules:[],specifications:[]});
 const shirt=product('pagination-shirt','T Shirt');shirt.specifications=[{id:'pagination-colour',name:'Main colour',role:'colour',mode:'per_person',defaultValue:'',required:true,groupRules:[],attachments:[]}];
 const order={orderId:'production-pagination',status:'Active',archived:false,details:{orderNo:'PAGINATION-209',clientName:'Large pagination fixture',contactNumber:'9999999999',orderDate:'2026-10-26',deliveryDate:'',clientType:'School / Institution',billTo:'',shipTo:'',contactPerson:'',attnRequired:false,remarks:''},fields:[],products:[shirt,product('pagination-track','Track Pant')],measurements:[{id:'pagination-length',name:'Length',type:'number',appliesTo:['pagination-shirt'],requiredMode:'Always'},{id:'pagination-waist',name:'Waist',type:'number',appliesTo:['pagination-shirt'],requiredMode:'Always'},{id:'pagination-track-length',name:'Length',type:'number',appliesTo:['pagination-track'],requiredMode:'Always'},{id:'pagination-track-waist',name:'Waist',type:'number',appliesTo:['pagination-track'],requiredMode:'Always'}],records:colours.map((colour,i)=>({recordId:'pagination-'+i,personId:'pagination-'+i,values:{'spec:pagination-colour':colour,'measurement:pagination-length:product:pagination-shirt':22+(i%3)*2,'measurement:pagination-waist:product:pagination-shirt':24+(Math.floor(i/3)%8)*2,'measurement:pagination-track-length:product:pagination-track':32+(i%5)*2,'measurement:pagination-track-waist:product:pagination-track':24+(Math.floor(i/5)%8)*2}})),updatedAt:new Date().toISOString(),revisions:[]};
 await seed(order);await navigate('Home');await navigate('Production');const ui=page.locator('.productionWorkspace');await ui.getByRole('button',{name:uiLabel('New handoff', true),exact:true}).click();await ui.getByRole('textbox',{name:uiLabel('Find order by any detail', true),exact:true}).fill('Large pagination fixture');await ui.getByRole('checkbox',{name:uiLabel('PAGINATION-209 · Large pagination fixture', true),exact:true}).check();await ui.getByRole('button',{name:uiLabel('Create Handoff', true),exact:true}).click();
 await ui.getByRole('region',{name:uiLabel('Production Document',true)}).waitFor();const sourceRows=await ui.locator('.productionPrintSheet tbody>tr,.productionPrintSheet tfoot>tr').count(),expectedRows=await ui.locator('.productionPrintSheet .productionProductTable').evaluateAll(products=>products.flatMap((product,index)=>[...product.querySelectorAll('tbody>tr,tfoot>tr')].map((_,row)=>index+':'+row)));assert.ok(sourceRows>130,'fixture exercises long garment tables across pages');
 const modal=ui.getByRole('region',{name:uiLabel('Production document', true),exact:true}),preview=modal.frameLocator('iframe');await preview.locator('.productionPage').first().waitFor({timeout:20000});
 await modal.getByRole('button',{name:'Print',exact:true}).waitFor();
 assert.equal(await modal.locator('.documentViewerActions .documentMore,.productionZoom').count(),0);
 await page.waitForFunction(()=>document.querySelector('.productionPaperStage iframe')?.style.transform);
 for(const width of [1366,390]){
  await page.setViewportSize({width,height:width===390?844:768});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const bounds=await modal.locator('iframe').boundingBox();
  const box=await modal.locator('.productionPaperViewport').boundingBox();
  if(process.env.HANDOFF_PREVIEWS)await page.screenshot({path:process.env.HANDOFF_PREVIEWS+'/handoff-'+width+'.png'});
  assert.ok(bounds.x>=box.x-1&&bounds.x+bounds.width<=box.x+box.width+1&&bounds.y>=box.y-1&&bounds.y+bounds.width*297/210<=box.y+box.height+1,JSON.stringify({width,box,bounds}));
  assert.ok(box.y+box.height<=page.viewportSize().height+1,JSON.stringify(box));
  await preview.locator('body').evaluate(body=>body.dispatchEvent(new body.ownerDocument.defaultView.WheelEvent('wheel',{deltaY:-100,ctrlKey:true,bubbles:true})));
  await page.waitForFunction(w=>document.querySelector('.productionPaperStage iframe').getBoundingClientRect().width>w+1,bounds.width);
  await preview.locator('body').dispatchEvent('dblclick');
  await page.waitForFunction(w=>Math.abs(document.querySelector('.productionPaperStage iframe').getBoundingClientRect().width-w)<1,bounds.width);
 }
 assert.ok(await preview.locator('.productionSourceOrder strong').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=30));
 const colors=await preview.locator('.productionPage').first().evaluate(sheet=>['.productionPageHeader','thead th','.productionSpecificationHeader th'].map(selector=>getComputedStyle(sheet.querySelector(selector)).backgroundColor));
 assert.deepEqual(colors,['rgb(245, 242, 56)','rgb(55, 59, 58)','rgb(233, 235, 234)']);
 const result=await preview.locator('body').evaluate(body=>{
  const byColour=new Map();
  let current='';
  for(const row of body.querySelectorAll('[data-production-source-row]')){
   if(row.classList.contains('productionSpecificationHeader'))current=row.textContent;
   else if(row.hasAttribute('data-production-total'))current='';
   else if(current)byColour.set(current,(byColour.get(current)||0)+Number(row.cells[1].textContent));
  }
  return ({pages:[...body.querySelectorAll('.productionPage')].map(page=>({items:page.querySelectorAll('[data-production-source-row]:not(.productionSpecificationHeader):not([data-production-total])').length,footer:page.querySelector('.productionPageFooter').textContent,overflow:[...page.querySelectorAll('.productionPageColumn')].some(col=>[...col.children].some(section=>section.getBoundingClientRect().bottom>col.getBoundingClientRect().bottom+1))})),rows:[...body.querySelectorAll('[data-production-source-row]')].map(row=>row.dataset.productionSourceRow),totals:[...body.querySelectorAll('[data-production-total]')].map(row=>row.textContent),colours:[...byColour],continuations:body.querySelectorAll('.productionContinuationHeader').length});});
 assert.doesNotMatch(await preview.locator("body").innerText(),/\d+ Pieces/i);
 assert.equal(result.pages.length,2,'large two-product order uses two filled A4 pages without a heading-only first page');assert.ok(result.pages.every(page=>page.items>0&&!page.overflow),'every page contains complete rows within its printable columns');assert.equal(result.rows.length,sourceRows);assert.deepEqual(result.rows,expectedRows,'pagination preserves every row in reading order');assert.equal(new Set(result.rows).size,sourceRows,'each source row appears exactly once');assert.equal(result.totals.length,2,'garment totals appear once, at the final rows');assert.match(result.totals[0],/Total T Shirt209/i);assert.match(result.totals[1],/Total Track Pant209/i);for(const [colour,qty] of [['Blue Milange',33],['Carrot',88],['Gray',29],['Maroon',59]])assert.ok(result.colours.some(([label,total])=>label.includes(colour)&&total===qty));assert.ok(result.continuations>0,'continued colour groups retain their colour heading');
 assert.equal(await preview.locator('.productionPageHeader .productionSourceOrder').count(),result.pages.length,'every page identifies the client and order');assert.ok(await preview.locator('.productionPageHeader .productionSourceOrder').evaluateAll(nodes=>nodes.every(node=>node.textContent.includes('Large pagination fixture')&&node.textContent.includes('PAGINATION-209'))));
 assert.deepEqual(result.pages.map(page=>page.footer),['Page 1 of 2','Page 2 of 2']);
 await page.setViewportSize({width:390,height:844});
 const printHtml=await preview.locator('html').evaluate(el=>el.outerHTML);const printContext=await page.context().browser().newContext();const popup=await printContext.newPage();await popup.setContent(printHtml);await popup.locator('.productionPage').first().waitFor();const nativePdf=await popup.pdf({format:'A4',printBackground:true,preferCSSPageSize:true});assert.equal((nativePdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,result.pages.length,'native Chrome printing has exactly the measured page count');await printContext.close();
 assert.equal(await modal.getByRole('button',{name:'Download PDF'}).count(),0);
 await preview.locator('body').evaluate(body=>{body.ownerDocument.defaultView.print=()=>{body.dataset.printed='yes'};});
 await modal.getByRole('button',{name:'Print',exact:true}).click();
 await preview.locator('body[data-printed=yes]').waitFor();
 assert.equal(await page.locator('.documentSaveChoice').count(),0);
 if(process.env.PRODUCTION_SCREENSHOTS){const dir=process.env.PRODUCTION_SCREENSHOTS;fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'large-production-native.pdf'),nativePdf);}
 await page.setViewportSize({width:1365,height:900});if(await ui.locator('.productionSimpleEditor').isVisible())await require('./click-back.cjs')(ui.getByRole('button',{name:uiLabel('Back', true),exact:true}));await confirmAppDialog(page,true);await navigate('Home');console.log('PASS: 209-person production pagination, complete first page, continued colours, exact colour/garment totals, native PDF page count and direct mobile printing.');
};
