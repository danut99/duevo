const {chromium}=require('C:/Users/Danut/.codex/dragon-preview-tools/node_modules/playwright');
const assert=require('node:assert/strict');

const base=(process.env.TEST_APP_URL||'http://127.0.0.1:5180').replace(/\/$/,'');

async function firstScreen(locator,viewport){
 const box=await locator.boundingBox();
 assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width&&box.y+box.height<=viewport.height,
  await locator.evaluate(element=>element.outerHTML.slice(0,200))+' is outside the first screen');
 return box;
}

(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const viewport={width:360,height:640};
  const page=await browser.newPage({serviceWorkers:'block',viewport,locale:'ro-RO'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  let googleEnabled=false;
  await page.route('**/auth/v1/**',async route=>{
   const url=new URL(route.request().url());
   if(url.pathname.endsWith('/settings'))return route.fulfill({json:{external:{google:googleEnabled,email:true},mailer_autoconfirm:true}});
   if(url.pathname.endsWith('/token'))return route.fulfill({status:400,json:{error_code:'invalid_credentials',msg:'Invalid login credentials'}});
   return route.abort();
  });

  await page.goto(base+'/');
  const google=page.locator('.ep-hero-google-button');
  const email=page.getByRole('link',{name:'Creează cont cu email',exact:true});
  const examples=page.locator('.ep-hero-situations');
  await google.waitFor();
  assert.equal(await examples.getByRole('listitem').count(),4);
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(await google.evaluate(element=>getComputedStyle(element,'::before').animationName),'ep-orange-sweep');
  for(const [width,height] of [[320,640],[360,640],[390,844]]){
   await page.setViewportSize({width,height});
   for(const theme of ['carbon','obsidian']){
    await page.locator('.ep-welcome').evaluate((element,value)=>element.dataset.theme=value,theme);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'landing overflow at '+width);
    const googleBox=await google.boundingBox();
    const emailBox=await email.boundingBox();
    const previewBox=await page.locator('.ep-hero-preview').boundingBox();
    const headingBox=await page.locator('#welcome-heading').boundingBox();
    const examplesBox=await examples.boundingBox();
    assert(previewBox.y+previewBox.height<=headingBox.y,'preview must precede the mobile hero heading');
    assert(examplesBox.y+examplesBox.height<=googleBox.y&&googleBox.y+googleBox.height<=emailBox.y);
   }
  }
  await page.setViewportSize(viewport);
  await google.click();
  await page.getByRole('alert').getByText(/Google nu este disponibilă/).waitFor();
  await email.click();
  await page.waitForURL('**/register');

  const address=page.getByLabel('Adresa de email',{exact:true});
  const password=page.getByLabel('Parola',{exact:true});
  const submit=page.getByRole('button',{name:'Creează cont cu email',exact:true});
  const authGoogle=page.getByRole('button',{name:'Continuă cu Google',exact:true});
  assert((await firstScreen(authGoogle,viewport)).y<(await firstScreen(address,viewport)).y);
  await firstScreen(password,viewport);
  await firstScreen(submit,viewport);
  await password.fill('short');
  assert.equal(await password.evaluate(input=>input.validity.tooShort),true);
  await page.getByRole('button',{name:'Arată parola',exact:true}).click();
  assert.equal(await password.getAttribute('type'),'text');
  await page.getByRole('button',{name:'Ascunde parola',exact:true}).click();
  assert.equal(await password.getAttribute('type'),'password');

  await page.locator('.auth-switch a').click();
  await page.waitForURL('**/login');
  await address.fill('fixture@example.test');
  await password.fill('wrong-password');
  await page.getByRole('button',{name:'Intră în cont cu email',exact:true}).click();
  assert.equal(await page.getByRole('alert').textContent(),'Verifică adresa de email și parola.');

  googleEnabled=true;
  let authorize;
  await page.route('**/auth/v1/authorize?**',route=>{
   authorize=new URL(route.request().url());
   return route.fulfill({body:'Google authorization fixture',contentType:'text/plain'});
  });
  await authGoogle.click();
  await page.waitForURL('**/auth/v1/authorize?**');
  assert.equal(authorize.searchParams.get('provider'),'google');
  assert.equal(authorize.searchParams.get('redirect_to'),base+'/app');
  assert.deepEqual(errors,[]);
  console.log('PASS: preview precedes the mobile hero copy and signup, the signup form fits, and Google handoff and email error work.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
