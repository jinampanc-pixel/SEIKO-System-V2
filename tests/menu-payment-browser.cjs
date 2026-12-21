const assert=require('node:assert/strict');
module.exports=async({page,navigate,billing,base})=>{
 if(!process.argv.includes('--mobile-device'))await page.setViewportSize({width:1280,height:1100});
 await navigate('Home');await page.getByRole('button',{name:'Open Menu',exact:true}).click();
 const mainMenu=page.getByRole('navigation',{name:'Modules',exact:true});const menuBounds=await mainMenu.boundingBox();assert.equal(await mainMenu.locator('.moduleMenuHead').isVisible(),process.argv.includes('--mobile-device'),'close icon is mobile-only');assert.equal(await mainMenu.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)','menu uses the locked Seiko Uniforms white surface');assert.ok(await mainMenu.locator('.nav').evaluateAll(rows=>rows.every(row=>{const icon=row.querySelector('span').getBoundingClientRect(),label=row.querySelector('small'),r=label.getBoundingClientRect();return getComputedStyle(label).textAlign==='left'&&r.left-icon.right>=6&&r.left-icon.right<=14;})),'menu text is left aligned beside its icon');await page.screenshot({path:`work/menu-alignment-${process.argv.includes('--mobile-device')?'mobile':'desktop'}.png`});await mainMenu.screenshot({path:`work/menu-proof-${process.argv.includes('--mobile-device')?'mobile':'desktop'}.png`});assert.ok(await page.evaluate(({y,height})=>Math.abs(y)<2&&Math.abs(height-innerHeight)<2,menuBounds),'menu fills viewport height');const businessBox=await mainMenu.locator('.globalBusinessNavigator').boundingBox();const firstRow=await mainMenu.locator('.nav[data-menu-key="home"]').boundingBox();assert.ok(businessBox.y<firstRow.y,'business switcher stays at the top');assert.ok(await mainMenu.locator('.nav').evaluateAll(es=>es.every(e=>e.getBoundingClientRect().height>=43)),'menu rows retain their height');assert.equal(await mainMenu.getByRole('button',{name:'Reorder Menu',exact:true}).count(),0);await page.keyboard.press('Escape');await mainMenu.waitFor({state:'detached'});await page.getByRole('button',{name:'Open Menu',exact:true}).click();await mainMenu.getByRole('button',{name:/Settings$/,exact:false}).click();
 const settingsDialog=page.getByRole('dialog',{name:/Settings ·/});assert.equal(await settingsDialog.getByRole('button',{name:'Appearance',exact:true}).count(),0,'Seiko branding has no custom theme controls');assert.equal(await settingsDialog.locator('input[type=color]').count(),0,'locked palette cannot be edited');await settingsDialog.getByRole('button',{name:'Menu Layout',exact:true}).click();const menu=page.locator('.menuLayoutPreview');
 const orders=menu.locator('.nav[data-menu-key="orders"]'),labels=menu.locator('.nav[data-menu-key="labels"]');
 const before=await labels.evaluate(e=>Number(e.style.order));
 await labels.focus();await page.keyboard.press('ArrowUp');assert.equal(await labels.evaluate(e=>Number(e.style.order)),before-1);
 await labels.locator(".menuDragHandle").scrollIntoViewIfNeeded();
 await page.evaluate(()=>{window.touchTrace=[];for(const t of ["pointerdown","pointermove","pointerup","pointercancel"])document.addEventListener(t,e=>window.touchTrace.push([t,e.target.className,e.clientX,e.clientY]),true);});
 const from=await labels.locator('.menuDragHandle').boundingBox(),to=await orders.boundingBox();
 if(process.argv.includes('--mobile-device')){
  const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:from.x+from.width/2,y:from.y+from.height/2}]});await page.waitForTimeout(400);await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:to.x+to.width/2,y:to.y+to.height/2}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
 }else{await page.mouse.move(from.x+from.width/2,from.y+from.height/2);await page.mouse.down();await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:8});await page.mouse.up();}
 if(await labels.evaluate(e=>Number(e.style.order))!==before)console.log('DRAG TRACE',JSON.stringify({from,to,events:await page.evaluate(()=>window.touchTrace),touch:await labels.locator('.menuDragHandle').evaluate(e=>getComputedStyle(e).touchAction)}));
 assert.equal(await labels.evaluate(e=>Number(e.style.order)),before,'pointer drag moves the item');
 await labels.focus();await page.keyboard.press('ArrowDown');const reordered=await labels.evaluate(e=>Number(e.style.order));

 const catalogSwitch=menu.getByRole("switch",{name:"Catalog",exact:true});
 assert.equal(await menu.getByRole("switch",{name:"Settings"}).count(),0);
 assert.equal(await menu.getByRole("switch",{name:"Sign Out"}).count(),0);
 await catalogSwitch.click();
 assert.equal(await catalogSwitch.getAttribute("aria-checked"),"false");
 await menu.getByRole("switch",{name:"Scan",exact:true}).click();
 await menu.getByRole("switch",{name:"MeTh Jobs",exact:true}).click();
 const settings=menu.locator('.nav[data-menu-key="settings"]');assert.ok(await settings.evaluate(e=>parseFloat(getComputedStyle(e).borderTopWidth)>0),'separate divider above Settings');
 await settingsDialog.getByRole('button',{name:'Close Settings',exact:true}).click();await page.mouse.click(5,5);await page.reload();await page.getByRole('button',{name:'Open Menu',exact:true}).click();assert.equal(await page.locator('.moduleMenu .nav[data-menu-key="labels"]').evaluate(e=>Number(e.style.order)),reordered,'menu arrangement persists');
 const catalogNav=mainMenu.locator('.nav[data-menu-key="catalog"]');
 await mainMenu.locator('.nav[data-menu-key="meth jobs"][data-menu-hidden]').waitFor({state:'attached'});
 assert.equal(await mainMenu.locator('.moduleMenuSettings > .nav[data-menu-key="settings"]').evaluate(e=>getComputedStyle(e).borderTopWidth),'0px','no duplicate divider when MeTh Jobs is hidden');
 await catalogNav.waitFor({state:'attached'});
 assert.equal(await catalogNav.isVisible(),false);
 assert.equal(await mainMenu.locator('.nav[data-menu-key="scan"]').isVisible(),false);
 await mainMenu.getByRole('button',{name:/Settings$/}).click();
 await settingsDialog.getByRole('button',{name:'Menu Layout',exact:true}).click();
 await catalogSwitch.click();
 assert.equal(await catalogSwitch.getAttribute("aria-checked"),"true");
 assert.equal(await labels.evaluate(e=>Number(e.style.order)),reordered);
 await settingsDialog.getByRole("button",{name:"Reset Menu"}).click();
 assert.equal(await menu.getByRole("switch",{name:"Scan",exact:true}).getAttribute("aria-checked"),"true");
 assert.equal(await labels.evaluate(e=>Number(e.style.order)),before);
 await settingsDialog.getByRole('button',{name:'Close Settings',exact:true}).click();
 await page.mouse.click(5,5);
 await navigate('Billing');
 const region=page.getByRole('region',{name:/SEIKO Billing/i});
 for(const width of [390,1280]){
  await page.setViewportSize({width,height:844});
  assert.ok(await region.locator('.billingRegisterToolbar').evaluate(el=>{
   const primary=el.querySelector('.billingCreateMenu>button').getBoundingClientRect();
   const icons=[...el.querySelectorAll('.billingListTools>button,.billingListTools .billingFilters>summary')].map(e=>e.getBoundingClientRect());
   return icons.length===3&&icons.every(r=>r.top>=primary.bottom&&Math.abs(r.top-icons[0].top)<2)&&Math.abs(icons[2].right-primary.right)<2;
  }),'Billing controls aligned below New Document at '+width);
  const search=region.getByRole('button',{name:'Search Billing',exact:true});
  const field=region.getByRole('textbox',{name:'Find Bill',exact:true});
  assert.equal(await field.count(),0);
  await search.click();
  assert.ok(await field.evaluate(el=>document.activeElement===el&&el.getBoundingClientRect().right<=innerWidth));
  await field.fill('test search');
  await field.press('Escape');
  assert.equal(await field.count(),0);
  await search.click();assert.equal(await field.inputValue(),'');
  await region.getByRole('button',{name:'Close billing search'}).click();
  await region.locator('.billingCreateMenu>button.primary').click();const panel=region.locator('.billingCreateMenu>div');await panel.waitFor();
  assert.equal(await panel.evaluate(e=>e.matches(':popover-open')),true);
  const box=await panel.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1&&box.y>=0&&box.y+box.height<=844,'menu fits viewport');
  await page.mouse.move(5,5);assert.equal(await panel.isVisible(),true,'pointer departure does not close menu');
  await panel.getByRole('button',{name:'+ Quotation',exact:true}).focus();assert.equal(await panel.isVisible(),true,'focus stays in menu');
  await page.keyboard.press('Escape');assert.equal(await panel.isVisible(),false);await region.locator('.billingCreateMenu>button.primary').click();await page.mouse.click(5,5);assert.equal(await panel.isVisible(),false);
 }
 await region.locator('.billingCreateMenu>button.primary').click();await region.getByRole('button',{name:'Payment Slip',exact:true}).click();
 const form=page.getByRole('dialog',{name:'Quick Payment Slip',exact:true});await form.waitFor();await form.getByLabel('Payer Name',{exact:true}).fill('Quick payer');await form.getByLabel('Amount Received ₹',{exact:true}).fill('75');
 await form.getByRole('button',{name:'Save and Print',exact:true}).click();await form.waitFor({state:'detached'});
 const response=await billing.POST(new Request(base+'/api/erp/billing',{method:'POST',body:JSON.stringify({operation:'list'})}));let ledger=await response.json();const saved=ledger.payments.find(p=>p.clientName==='Quick payer');assert.ok(saved);assert.equal(saved.orderId,'');
 const preview=page.getByRole('dialog',{name:saved.receiptNumber,exact:true});await preview.waitFor();await preview.locator('.documentMore>summary').first().click();await preview.getByRole('button',{name:'Link to Order / Invoice',exact:true}).click();
 const picker=page.getByRole('dialog',{name:'Choose Order or Invoice for Payment',exact:true});await picker.waitFor();await picker.getByRole('button',{name:/Smoke School.*SMOKE-001/}).click();await picker.waitFor({state:'detached'});
 ledger=await (await billing.POST(new Request(base+'/api/erp/billing',{method:'POST',body:JSON.stringify({operation:'list'})}))).json();assert.equal(ledger.payments.filter(p=>p.id===saved.id).length,1);assert.equal(ledger.payments.find(p=>p.id===saved.id).orderId,'smoke-order');assert.equal(ledger.payments.find(p=>p.id===saved.id).receiptNumber,saved.receiptNumber);
 await preview.locator('.documentMore>summary').first().click();await preview.getByRole('button',{name:'Record Refund',exact:true}).click();
 const refundForm=page.getByRole('dialog',{name:'Record Refund · '+saved.receiptNumber,exact:true});await refundForm.waitFor();
 await refundForm.getByLabel('Amount Refunded ₹',{exact:true}).fill('25');await refundForm.getByLabel('Refund Reason',{exact:true}).fill('Unused advance returned');
 for(const width of [390,1280]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'refund form fits '+width);if(process.env.UI_AUDIT_OUTPUT_DIR)await page.screenshot({path:process.env.UI_AUDIT_OUTPUT_DIR+'/refund-'+width+'.png'});}
 await refundForm.getByRole('button',{name:'Save and Print',exact:true}).click();await refundForm.waitFor({state:'detached'});
 ledger=await (await billing.POST(new Request(base+'/api/erp/billing',{method:'POST',body:JSON.stringify({operation:'list'})}))).json();
 const refund=ledger.payments.find(p=>p.refundOf===saved.id);assert.ok(refund);assert.equal(refund.amount,-25);assert.match(refund.receiptNumber,/^RFD-/);
 assert.equal(ledger.payments.find(p=>p.id===saved.id).amount,75);assert.equal(ledger.payments.find(p=>p.id===saved.id).refundedAmount,25);
 await page.getByRole('dialog',{name:refund.receiptNumber,exact:true}).waitFor();
 console.log('PASS: bounded menus, persistent reordering, quick payment/linking and desktop/mobile refund entry with a numbered receipt preserve the original payment.');
};
