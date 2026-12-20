const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async({page,navigate,seed,order})=>{
 const output=process.env.UI_AUDIT_OUTPUT_DIR||'work/workspace-redesign';fs.mkdirSync(output,{recursive:true});
 for(let i=1;i<=8;i++){const item=structuredClone(order);item.orderId='design-'+i;item.details.orderNo='DESIGN-'+String(i).padStart(3,'0');item.details.clientName=i===1?'Greenfield International School and Higher Secondary Institute':'Reference School '+i;item.details.deliveryDate=new Date(Date.now()+i*86400000).toISOString().slice(0,10);await seed(item);}
 await page.reload();await navigate('Home');
 for(const width of [360,390,768,1024,1366,1920]){
  await page.setViewportSize({width,height:1000});await navigate('Home');const home=page.locator('.seikoOperationalDashboard');await home.waitFor();await home.getByRole('region',{name:'Order summary',exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Home fits '+width);
  assert.ok(await home.locator('h1').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=28),'readable heading');
  const rail=page.getByRole('navigation',{name:'Workspace navigation',exact:true});assert.equal(await rail.count(),0,'original right-side menu is the only navigation');
  if(await rail.isVisible()){const r=await rail.boundingBox();assert.ok(r.x>=0&&r.x+r.width<=width+1,'navigation stays in viewport');}
  const row=home.locator('.homeOrderOperationalRow').first();await row.waitFor();const bounds=await row.boundingBox();const controls=await row.locator('button,select,input').evaluateAll(nodes=>nodes.filter(n=>n.checkVisibility()).map(n=>({text:n.getAttribute('aria-label')||n.textContent,box:n.getBoundingClientRect().toJSON()})));await page.screenshot({path:output+'/home-'+width+'.png',fullPage:true});assert.ok(controls.every(c=>c.box.x>=bounds.x-1&&c.box.right<=bounds.x+bounds.width+2),'Home row controls fit '+width+' '+JSON.stringify({bounds,controls}));
  assert.equal(await page.locator('body').evaluate(el=>getComputedStyle(el).scrollbarColor),'rgb(86, 91, 88) rgba(0, 0, 0, 0)');
  assert.equal(await page.locator('.assistantLauncher').evaluate(el=>getComputedStyle(el).borderTopWidth),'0px');
  const details=row.getByRole('button',{name:/Order Details for/});await details.click();const homeSummary=page.getByRole('dialog',{name:'Order Summary',exact:true});await homeSummary.waitFor();const summaryBounds=await homeSummary.boundingBox();assert.ok(summaryBounds.x>=0&&summaryBounds.x+summaryBounds.width<=width+1);await homeSummary.getByRole('button',{name:'Close Order Summary',exact:true}).click();
  await page.screenshot({path:output+'/home-'+width+'.png',fullPage:true});
  await navigate('Orders');const orders=page.locator('.ordersPage');await orders.locator('.orderRow').first().waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Orders fits '+width);
  assert.ok(await orders.locator('.appBackControl').first().evaluate(el=>el.getBoundingClientRect().height===44&&el.getBoundingClientRect().width===72&&parseFloat(getComputedStyle(el).fontSize)>=14),'Back button matches compact dimensions');
  const tools=orders.getByRole('group',{name:'Order list tools'});
  assert.equal(await tools.locator('button svg').count(),4);
  assert.equal(await tools.innerText(),'');
  assert.ok(await tools.evaluate(el=>Math.abs(el.getBoundingClientRect().top-el.parentElement.querySelector('button.primary').getBoundingClientRect().top)<3),'New Order aligned at '+width);
  const corners=await orders.locator('.orderList').evaluate(list=>[getComputedStyle(list.firstElementChild).borderTopLeftRadius,getComputedStyle(list.lastElementChild).borderBottomRightRadius]);
  assert.deepEqual(corners,['13px','13px']);
  await tools.getByRole('button',{name:'Search Orders'}).click();
  await orders.getByRole('textbox',{name:'Search Orders',exact:true}).fill('Reference School 3');await page.waitForFunction(()=>document.querySelectorAll('.ordersPage .orderRow').length===1);assert.match(await orders.locator('.orderRow').innerText(),/Reference School 3/);await orders.getByRole('textbox',{name:'Search Orders',exact:true}).fill('');
  await tools.getByRole('button',{name:'Sort Orders'}).click();
  await orders.getByRole('button',{name:'Order number ↑'}).click();await orders.locator('.orderRow').filter({hasText:'DESIGN-003'}).getByRole('button',{name:'View Summary',exact:true}).click();const summary=orders.getByRole('region',{name:'Selected order summary',exact:true});await summary.getByRole('heading',{name:'DESIGN-003',exact:true}).waitFor();assert.match(await summary.locator('tbody').innerText(),/Vest\s+2/,'summary uses saved garment quantities');await orders.getByRole('dialog',{name:'Order Summary',exact:true}).getByRole('button',{name:'Close Order Summary',exact:true}).click();await page.screenshot({path:output+'/orders-'+width+'.png',fullPage:true});
 }
 await page.setViewportSize({width:1366,height:1000});await navigate('Home');await page.locator('.seikoOperationalDashboard').waitFor();await page.getByRole('button',{name:'Search App',exact:true}).click();const lookup=page.getByRole('dialog',{name:'Search App',exact:true});await lookup.waitFor();await lookup.getByRole('button',{name:'Close',exact:true}).click();
 await page.getByRole('button',{name:'Record Payment',exact:true}).click();const picker=page.locator('.paymentTargetPicker');await picker.waitFor();assert.equal(await picker.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');assert.equal(await picker.locator('header').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(245, 242, 56)');assert.equal(await picker.locator('.paymentTargetRow').first().evaluate(el=>getComputedStyle(el).color),'rgb(23, 26, 25)');await picker.screenshot({path:output+'/record-payment.png'});await picker.getByRole('button',{name:/Close/,exact:false}).click();
 await navigate('Billing');await page.locator('.billingCreateMenu>button.primary').waitFor();
 const billingStyles=await page.locator('.phase2Toolbar .phase2Actions>button.primary,.phase2Toolbar .billingCreateMenu>button.primary').evaluateAll(items=>items.map(el=>{const s=getComputedStyle(el);return [s.height,s.fontSize,s.fontWeight,s.fontFamily,s.backgroundColor,s.borderRadius]}));
 assert.equal(billingStyles.length,2);assert.deepEqual(billingStyles[1],billingStyles[0]);
 const restricted={user:{displayName:'Read-only audit',email:'readonly@example.invalid'},businesses:[{businessId:'seiko',businessName:'Seiko Uniforms',role:'viewer',modules:['home','orders'],permissions:['orders.view']}]};
 await page.route('**/api/erp/session',route=>route.fulfill({json:{ok:true,data:restricted}}));await page.route('**/api/seiko',route=>route.fulfill({json:{ok:true,data:restricted}}));await page.reload();await page.locator('.seikoOperationalDashboard').waitFor();
 for(const width of [390,1366]){await page.setViewportSize({width,height:1000});const nav=page.getByRole('navigation',{name:'Workspace navigation',exact:true});for(const label of ['Billing','Production','Labels','Settings'])assert.equal(await nav.getByRole('button',{name:label,exact:true}).count(),0,'restricted navigation omits '+label);assert.equal(await page.getByRole('button',{name:'Record Payment',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'+ New Order',exact:true}).count(),0);assert.equal(await page.locator('.overview>.moduleGrid').isVisible(),false,'unavailable quick access modules stay hidden');}
 console.log('PASS: reference Home/Orders design at six widths, readable typography, bounded navigation and row controls, searchable orders, compact Back button and branded Record Payment.');
};
