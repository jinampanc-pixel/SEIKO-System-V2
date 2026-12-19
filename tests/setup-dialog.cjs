module.exports=async function setupDialog(page,section){
 const dialog=page.locator('dialog.setupFormDialog[open]');
 if(await dialog.count())await dialog.locator('footer').getByRole('button',{name:'Done',exact:true}).click();
 if(section){
  await page.getByRole('button',{name:'Edit '+section,exact:true}).click();
  await dialog.waitFor();
 }
};
