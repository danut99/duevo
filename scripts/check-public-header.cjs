const assert=require('node:assert/strict');
const {chromium}=require('C:/Users/Danut/.codex/dragon-preview-tools/node_modules/playwright');
const {en:{guides}}=require('../src/public-landing-content.json');
const base=process.env.TEST_APP_URL||'http://127.0.0.1:5194';

(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  for(const path of ['/privacy/','/terms/','/ghiduri/']){
   await page.goto(base+path);
   await page.locator('.rivse-header .du-language-button').waitFor();
   assert.equal(await page.locator('.rivse-header .ep-theme-switch').count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
  await page.goto(base+'/privacy/');
  await page.locator('.rivse-header .du-language-button').click();
  await page.getByRole('button',{name:'English',exact:true}).click();
  await page.waitForURL('**/en/privacy/');
  await page.getByRole('heading',{name:'Rivse Privacy Policy',exact:true}).waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  await page.getByRole('link',{name:'Terms of service',exact:true}).click();
  await page.waitForURL('**/en/terms/');
  await page.getByRole('heading',{name:'Terms of service',exact:true}).waitFor();
  await page.goto(base+'/ghiduri/reinnoire-casco/');
  await page.waitForURL('**/ro/ghiduri/reinnoire-casco/');
  await page.locator('.rivse-header .du-language-button').click();
  await page.getByRole('button',{name:'English',exact:true}).click();
  await page.waitForURL('**/en/guides/');
  await page.getByRole('heading',{name:'Document renewal checklist and expiry reminders',exact:true}).waitFor();
  for(const guide of guides.filter(guide=>guide.path!=='/en/guides/')){
   await page.locator(`main a[href="${guide.path}"]`).click();
   await page.waitForURL('**'+guide.path);
   await page.getByRole('heading',{level:1}).waitFor();
   assert.notEqual(await page.getByRole('heading',{level:1}).textContent(),'This guide is unavailable.');
   assert.equal(await page.locator('html').getAttribute('lang'),'en');
   await page.goto(base+guide.path.slice(0,-1));
   await page.locator('.rivse-header').waitFor();
   await page.goto(base+'/en/guides/');
  }
  await page.goto(base+'/en/guides/check-mot-expiry/');
  await page.waitForURL('**/en/guides/');
  await page.getByRole('heading',{name:'Document renewal checklist and expiry reminders',exact:true}).waitFor();
  await page.goto(base+'/en/guides/missing-guide/');
  await page.getByRole('heading',{name:'This guide is unavailable.'}).waitFor();
  assert.equal(new URL(page.url()).pathname,'/en/guides/missing-guide/');
  await page.goto(base+'/en/guides/');
  await page.locator('.rivse-header .du-language-button').click();
  await page.getByRole('button',{name:'Română',exact:true}).click();
  await page.waitForURL('**/ro/ghiduri/');
  await page.locator('.rivse-header .ep-theme-switch').click();
  assert.equal(await page.locator('body').getAttribute('data-theme'),'carbon');
  for(const path of ['/contact','/business']){
   await page.evaluate(()=>localStorage.removeItem('duevo-language'));
   await page.goto(base+path);
   await page.getByRole('button',{name:'Change language',exact:true}).click();
   assert.equal(await page.locator('html').getAttribute('lang'),'en');
   await page.getByRole('button',{name:'Română',exact:true}).click();
   await page.waitForURL('**/ro'+path+'/');
   await page.getByRole('button',{name:'Schimbă limba',exact:true}).waitFor();
   assert.equal(await page.locator('html').getAttribute('lang'),'ro');
   await page.goto(base+path);
   await page.getByRole('button',{name:'Schimbă limba',exact:true}).waitFor();
  }
  await page.goto(base+'/');
  await page.getByRole('link',{name:'Intră în cont',exact:true}).first().waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),'ro');
  assert.equal(await page.locator('.du-language-dialog[open]').count(),0);
  await page.goto(base+'/privacy/');
  await page.getByRole('heading',{name:'Politica de confidențialitate Rivse',exact:true}).waitFor();
  await page.goto(base+'/en/privacy/');
  await page.getByRole('heading',{name:'Rivse Privacy Policy',exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS: shared public header, language, theme, and mobile width.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
