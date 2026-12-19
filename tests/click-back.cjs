module.exports=async function clickBack(control){
 await control.scrollIntoViewIfNeeded();
 await control.dispatchEvent('wheel',{deltaY:-40});
 await control.click();
};
