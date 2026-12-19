const assert=require('node:assert/strict');
const open=require('./setup-dialog.cjs');
module.exports=async({page,order,seed,navigate,sqlite})=>{
 page.setDefaultTimeout(8000);
 const o=structuredClone(order);
 o.orderId='rates';o.details.orderNo='RATE-001';
 o.fields.push({id:'class',name:'Class',type:'dropdown',required:false,options:['1','2','3','4','5','6','7','8']});
 o.records[0].values['field:class']='2';
 o.commerce={quantityBasis:'ordered',people:{},deliveries:[],issues:[],rules:[{id:'vest-price',mode:'product',name:'Vest',rate:320,taxRate:0,hsnSac:'',fieldId:'',match:'',contents:[{productId:'vest',quantity:1}]}]};
 await seed(o);await page.reload();await navigate('Orders');
 const edit=async()=>{
  await require('./open-order-setup.cjs')(page.locator('.orderRow').filter({hasText:'RATE-001'}));
  await open(page,'Pricing');
  await page.locator('.priceRuleSummary').click();
 };
 await edit();
 const dialog=page.locator('.setupFormDialog');
 await dialog.getByLabel('Price Type').selectOption('variable');
 const add=dialog.getByLabel('Add pricing field');
 await add.selectOption('class');
 async function choose(i,values){
  const field=dialog.locator('.rateLine').nth(i).locator('.ruleValuePicker').first();
  await field.locator('summary').first().click();
  for(const name of values)await field.getByRole('checkbox',{name,exact:true}).check();
  await field.locator('summary').first().click();
 }
 await choose(0,['1','2','3','4']);
 await dialog.getByRole('button',{name:'+ Add Rate'}).click();
 await choose(1,['5','6','7','8']);
 await dialog.getByLabel('Rate 2',{exact:true}).fill('360');
 await add.selectOption('spec:fixture-size');
 assert.equal(await dialog.locator('.rateLine').count(),2);
 await dialog.getByRole('button',{name:'Remove pricing field 2'}).click();
 for(const width of [390,1365]){
  await page.setViewportSize({width,height:850});
  await dialog.locator('.variablePrices').scrollIntoViewIfNeeded();
  await page.screenshot({path:'work/rates-'+width+'.png'});
  assert.ok(await dialog.locator('.setupDialogBody').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'rate editor fits '+width);
 }
 await open(page);
 await page.getByRole('button',{name:'Save Changes',exact:true}).click();
 await page.locator('.orderSetup').waitFor({state:'detached'});
 const saved=JSON.parse(sqlite.prepare('SELECT document_json FROM erp_orders WHERE id=?').get(o.orderId).document_json);
 assert.equal(saved.commerce.rules.length,1);
 assert.deepEqual(saved.commerce.rules[0].rateTable.rows.map(r=>r.rate),[320,360]);
 await page.reload();await navigate('Orders');await edit();
 assert.equal(await dialog.getByLabel('Rate 2',{exact:true}).inputValue(),'360');
 console.log('PASS: two class rates on one garment, save and reopen');
};
