module.exports=async(page,form,orderId)=>{
 const trigger=form.getByRole('button',{name:'Search Bill Source',exact:true});
 if(await trigger.getAttribute('data-order-id')===orderId)return;
 await trigger.click();
 const dialog=page.getByRole('dialog',{name:'Find Bill Source',exact:true});
 await dialog.locator('button[data-order-id="'+orderId+'"]').click();
};
