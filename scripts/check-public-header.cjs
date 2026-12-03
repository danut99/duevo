const assert=require('node:assert/strict');
const {chromium}=require('C:/Users/Danut/.codex/dragon-preview-tools/node_modules/playwright');

(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  for(const path of ['/privacy/','/terms/','/ghiduri/']){
   await page.goto('http://127.0.0.1:5194'+path);
   await page.locator('.rivse-header .du-language-button').waitFor();
   assert.equal(await page.locator('.rivse-header .ep-theme-switch').count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
  await page.goto('http://127.0.0.1:5194/privacy/');
  await page.locator('.rivse-header .du-language-button').click();
  await page.getByRole('radio',{name:/English/}).check();
  await page.getByRole('button',{name:'Continue in English'}).click();
  assert.equal(await page.locator('section[data-language="en"]').isVisible(),true);
  await page.locator('.rivse-header .ep-theme-switch').click();
  assert.equal(await page.locator('body').getAttribute('data-theme'),'carbon');
  assert.deepEqual(errors,[]);
  console.log('PASS: shared public header, language, theme, and mobile width.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
