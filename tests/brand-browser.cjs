const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async({page,navigate,base})=>{
 fs.mkdirSync('work/brand-browser',{recursive:true});
 for(const width of [1366,390,360]){
  await page.setViewportSize({width,height:900});await navigate('(Home|Overview)');
  await page.waitForFunction(()=>document.body.dataset.seikoPalette==='true');
  await page.evaluate(()=>document.fonts.ready);
  const colours=await page.evaluate(()=>{const s=getComputedStyle(document.body);return {lemon:s.getPropertyValue('--brand-lemon').trim(),ink:s.getPropertyValue('--ink').trim(),font:s.fontFamily};});
  assert.equal(colours.lemon,'#F5F238');assert.equal(colours.ink,'#171A19');assert.match(colours.font,/DM Sans/);
  const headingFonts=await page.locator('h1:visible,h2:visible,h3:visible').evaluateAll(elements=>elements.map(el=>getComputedStyle(el).fontFamily));assert.ok(headingFonts.every(value=>value.includes('DM Sans')),'visible app headings use the actual selected font');
  const logo=page.locator('.topbar .businessWordmark.logo-seiko img').first();await logo.waitFor();
  await page.waitForFunction(()=>[...document.querySelectorAll('.businessWordmark.logo-seiko img')].some(i=>i.complete&&i.naturalWidth>0));
  assert.match(await logo.getAttribute('src'),/seiko-uniforms-v1\/logo-black.svg/);
  const bar=await page.locator('.topbar').evaluate(el=>({background:getComputedStyle(el).backgroundColor,height:el.getBoundingClientRect().height}));
  assert.equal(bar.background,'rgb(245, 242, 56)');assert.ok(bar.height>=80);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Home fits '+width);
  await page.screenshot({path:`work/brand-browser/home-${width}.png`,fullPage:true});
  for(const screen of ['Orders','Billing']){await navigate(screen);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),screen+' fits '+width);const headers=await page.locator('.topbar:visible,.phase2BrandHeader:visible').evaluateAll(elements=>elements.map(el=>getComputedStyle(el).backgroundColor));assert.ok(headers.length>0);assert.ok(headers.every(value=>value==='rgb(245, 242, 56)'),screen+' brand header remains lemon');}
  await page.screenshot({path:`work/brand-browser/billing-${width}.png`,fullPage:true});
 }
 const manifest=await (await page.request.get(base+'/manifest.webmanifest')).json();assert.equal(manifest.name,'Seiko Uniforms');
 for(const icon of manifest.icons){const r=await page.request.get(base+icon.src);assert.equal(r.status(),200,'brand icon available '+icon.src);}
 console.log('PASS: locked lemon/black palette, self-hosted DM Sans, stacked master logo, installed-app assets and Home/Orders/Billing at 360, 390 and 1366px.');
};
