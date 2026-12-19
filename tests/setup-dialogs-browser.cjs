const assert=require('node:assert/strict');
const open=require('./setup-dialog.cjs');
module.exports=async ({page})=>{
 await page.getByRole('button',{name:'+ New Order',exact:true}).click();
 const setup=page.locator('.orderSetup'),dialog=setup.locator('dialog.setupFormDialog');
 await setup.waitFor();
 const client=setup.getByLabel(/^Client Name/i).first();
 await open(page,'Client Details');
 await client.fill('Discard me');
 await page.keyboard.press('Escape');
 await open(page,'Client Details');
 assert.equal(await client.inputValue(),'');
 await client.fill('Sample School');
 await dialog.locator('input[type=tel]').fill('9999999999');
 await open(page);
 for(const width of [390,1365]){
  await page.setViewportSize({width,height:844});
  const create=setup.getByRole('button',{name:'Create Order',exact:true});
  assert.equal(await create.count(),1);
  assert.ok(await create.isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:'work/setup-summary-'+width+'.png'});
  for(const [step,name] of ['Client Details','Person Details','Product Details','Pricing'].entries()){
   await open(page,name);
   await page.waitForFunction(()=>document.activeElement?.closest('dialog.setupFormDialog'));
   const box=await dialog.boundingBox();
   assert.ok(box.x>=-1&&box.x+box.width<=width+1&&box.y>=-1&&box.y+box.height<=845);
   if(width===390)assert.equal(box.height,844);
   else assert.ok(box.width<width);
   await page.screenshot({path:'work/setup-dialog-'+width+'-'+step+'.png'});
   const overflow=await dialog.locator('.setupDialogBody').evaluate(el=>el.scrollWidth-el.clientWidth);
   assert.ok(overflow<=1,name+' fits '+width);
   await open(page);
  }
 }
 await open(page,'Client Details');
 assert.equal(await client.inputValue(),'Sample School');
 await client.fill('Discard this change');
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
 await open(page,'Client Details');
 assert.equal(await client.inputValue(),'Sample School');
 console.log('PASS: section drafts, Escape, Cancel, desktop and mobile dialog layout');
};
