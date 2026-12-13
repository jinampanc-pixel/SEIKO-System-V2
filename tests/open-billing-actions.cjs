module.exports=async preview=>{
 const menu=preview.locator('.documentViewerActions > .documentMore');
 if(await menu.getAttribute('open')===null)await menu.locator(':scope > summary').click();
};
