const {chromium}=require('C:/Users/Danut/.codex/dragon-preview-tools/node_modules/playwright');
const assert=require('node:assert/strict');

process.loadEnvFile('.env.local');
const origin=process.env.VITE_SUPABASE_URL;
const ref=new URL(origin).hostname.split('.')[0];
const uid='11111111-1111-4111-8111-111111111111';
const wallet='22222222-2222-4222-8222-222222222222';
const base=process.env.TEST_APP_URL||'http://127.0.0.1:5184';

async function fixture(page,language,{signedIn=true,subscriptions=[]}={}){
 const docs=[],errors=[];
 const user={id:uid,email:'fixture@example.test',aud:'authenticated',role:'authenticated',user_metadata:{duevo_language:language,duevo_country:'RO'}};
 const expiry=Math.floor(Date.now()/1000)+3600;
 const token=['{"alg":"HS256","typ":"JWT"}',JSON.stringify({sub:uid,role:'authenticated',exp:expiry})].map(value=>Buffer.from(value).toString('base64url')).join('.')+'.fixture';
 const session={access_token:token,refresh_token:'fixture',expires_at:expiry,expires_in:3600,token_type:'bearer',user};
 const state={docs,errors,subscriptions,tests:0,signups:0};
 page.setDefaultTimeout(12000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('https://fonts.googleapis.com/**',route=>route.abort());
 await page.addInitScript(({language,ref,session,signedIn})=>{
  localStorage.setItem('duevo-language',language);
  localStorage.setItem('duevo-country','RO');
  if(signedIn)localStorage.setItem('sb-'+ref+'-auth-token',JSON.stringify(session));
 },{language,ref,session,signedIn});
 await page.route(origin+'/**',async route=>{
  const request=route.request(),url=new URL(request.url());
  const post=request.method()==='POST';
  let response=[];
  if(url.pathname==='/auth/v1/settings')response={mailer_autoconfirm:true};
  else if(url.pathname==='/auth/v1/signup'){state.signups++;response=session;}
  else if(url.pathname==='/auth/v1/user')response=user;
  else if(url.pathname.endsWith('/wallet_profiles'))response=[{id:wallet,user_id:uid,name:language==='ro'?'Eu':'Me',is_default:true}];
  else if(url.pathname.endsWith('/rpc/ensure_wallet_profile'))response=wallet;
  else if(url.pathname.endsWith('/documents')){
   if(post){
    response={...request.postDataJSON(),version:1};
    docs.push(response);
   }else if(url.searchParams.get('limit')!=='0')response=docs;
  }else if(url.pathname.endsWith('/subscriptions')){
   if(post){
    response={...request.postDataJSON(),id:'33333333-3333-4333-8333-333333333333'};
    subscriptions.push(response);
   }else response=subscriptions;
  }else if(url.pathname==='/functions/v1/email'){
   if(request.postDataJSON().action==='test'){state.tests++;response={accepted:true};}
   else response={configured:true,verified:true,email:user.email,lastRun:new Date().toISOString(),preferences:{enabled:true,hour:9,timezone:'UTC'}};
  }else if(url.pathname==='/functions/v1/push')response={configured:false,scheduleReady:false,publicKey:null};
  await route.fulfill({json:response});
 });
 return state;
}

(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try {
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844}});
  const english=await fixture(page,'en',{signedIn:false});
  await page.goto(base+'/register');
  await page.locator('summary').getByText('Create account with email',{exact:true}).click();
  await page.getByLabel('Email address',{exact:true}).fill('fixture@example.test');
  await page.getByLabel('Password',{exact:true}).fill('FixturePassword123!');
  await page.getByRole('button',{name:'Create account with email',exact:true}).click();
  const welcome=page.getByRole('heading',{name:'Welcome to Rivse',exact:true});
  await welcome.waitFor();
  assert.equal(new URL(page.url()).pathname,'/overview');
  assert.equal(english.signups,1);

  for(const theme of ['obsidian','carbon']){
   await page.evaluate(theme=>localStorage.setItem('expiry-pocket-theme',theme),theme);
   await page.reload();
   await welcome.waitFor();
   for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:900});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'first steps overflow at '+width+' in '+theme);
    await page.screenshot({path:'outputs/first-steps-en-'+theme+'-'+width+'.png'});
   }
  }

  await page.getByRole('link',{name:'My documents',exact:true}).click();
  await page.getByRole('heading',{name:'My documents',exact:true}).waitFor();
  await page.getByText('No documents or deadlines saved yet.',{exact:true}).waitFor();
  assert.equal(await page.getByRole('searchbox').count(),0);
  for(const [folder,category] of [[/Personal & ID/,'Personal'],[/Car & Vehicle/,'Vehicles']]){
   await page.locator('.ep-folders').getByRole('button',{name:folder}).click();
   await page.locator('.ep-list-section .ep-empty').getByRole('button',{name:'Add document',exact:true}).click();
   await page.waitForURL(url=>url.pathname==='/documents/new'&&url.searchParams.get('category')===category);
   assert.equal(await page.locator('.ep-category-toggle').getByRole('button',{name:folder}).getAttribute('aria-pressed'),'true');
   await page.getByRole('button',{name:'Back',exact:true}).click();
  }
  await page.getByRole('link',{name:'Dashboard',exact:true}).click();
  await welcome.waitFor();
  await page.getByRole('button',{name:'Set up reminders',exact:true}).click();
  await page.getByRole('heading',{name:'Reminders',exact:true}).waitFor();
  await page.getByRole('heading',{name:'Email alerts',exact:true}).waitFor();
  await page.getByRole('link',{name:'Dashboard',exact:true}).click();

  await page.getByRole('button',{name:/^Personal document/}).click();
  await page.getByRole('button',{name:/Electronic Passport/}).click();
  assert.equal(await page.locator('#inp-expiry').inputValue(),'');
  assert.equal(await page.locator('#inp-issue').inputValue(),'');
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('button',{name:'Back',exact:true}).click();

  await page.getByRole('button',{name:/^Vehicle document/}).click();
  await page.locator('.ep-type-grid button').first().click();
  await page.getByRole('button',{name:'Add a vehicle',exact:true}).waitFor();
  assert.equal(await page.locator('#inp-expiry').inputValue(),'');
  await page.getByRole('link',{name:'Dashboard',exact:true}).click();

  await page.getByRole('button',{name:/^Custom deadline/}).click();
  await page.getByRole('heading',{name:'Add deadline',exact:true}).waitFor();
  assert.equal(await page.locator('#inp-title').inputValue(),'');
  assert.equal(await page.locator('#inp-expiry').inputValue(),'');
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await welcome.waitFor();

  await page.getByRole('button',{name:/^Subscription/}).click();
  await page.getByRole('heading',{name:'New subscription',exact:true}).waitFor();
  await page.getByRole('link',{name:'Dashboard',exact:true}).click();
  await welcome.waitFor();
  await page.getByRole('button',{name:/^Custom deadline/}).click();
  await page.locator('#inp-title').fill('Dentist appointment');
  const due=new Date();
  due.setDate(due.getDate()+5);
  await page.locator('#inp-expiry').fill(due.toLocaleDateString('sv-SE'));
  await page.getByRole('button',{name:'Save deadline',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByText('“Dentist appointment” saved.',{exact:true}).waitFor();
  await dialog.getByText(/First reminder:/).waitFor();
  assert.equal(await dialog.locator('.du-first-alerts').count(),0);
  assert.equal(english.docs.length,1);
  assert.equal(english.docs[0].entry_type,'other');
  await dialog.getByRole('button',{name:'Reminder settings',exact:true}).click();
  await page.getByRole('heading',{name:'Reminders',exact:true}).waitFor();
  await page.getByRole('link',{name:'Dashboard',exact:true}).click();
  await page.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
  await page.getByRole('heading',{name:'Dentist appointment',exact:true}).first().waitFor();
  assert.deepEqual(english.errors,[]);

  const subscriptions=await browser.newPage({serviceWorkers:'block'});
  const subscriptionState=await fixture(subscriptions,'en');
  await subscriptions.goto(base+'/app');
  await subscriptions.getByRole('heading',{name:'Welcome to Rivse',exact:true}).waitFor();
  await subscriptions.getByRole('button',{name:/^Subscription/}).click();
  const form=subscriptions.locator('.du-sub-form');
  await form.getByLabel('Service',{exact:true}).fill('Spotify');
  await form.locator('[name=amount]').fill('8');
  await form.getByLabel('Next payment',{exact:true}).fill(due.toLocaleDateString('sv-SE'));
  await form.getByRole('button',{name:'Save',exact:true}).click();
  await subscriptions.locator('.du-sub-list').getByText('Spotify',{exact:true}).waitFor();
  assert.equal(subscriptionState.subscriptions.length,1);
  await subscriptions.goto(base+'/overview');
  await subscriptions.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
  await subscriptions.locator('.du-sub-summary').getByText('Spotify',{exact:true}).waitFor();
  assert.deepEqual(subscriptionState.errors,[]);

  const skipped=await browser.newPage({serviceWorkers:'block'});
  await fixture(skipped,'en');
  await skipped.goto(base+'/overview');
  await skipped.getByRole('button',{name:'Explore dashboard',exact:true}).click();
  await skipped.getByRole('heading',{name:'No document deadlines yet',exact:true}).waitFor();
  await skipped.reload();
  await skipped.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();

  const romanian=await browser.newPage({serviceWorkers:'block'});
  const ro=await fixture(romanian,'ro');
  await romanian.goto(base+'/documents');
  await romanian.getByRole('heading',{name:'Bine ai venit în Rivse.',exact:true}).waitFor();
  await romanian.getByRole('button',{name:/Act auto/}).click();
  await romanian.locator('.ep-type-grid button').first().click();
  await romanian.getByRole('button',{name:'Salvează mașina',exact:true}).waitFor();
  await romanian.goto(base+'/documents');
  await romanian.getByRole('button',{name:/Alt termen/}).click();
  await romanian.getByRole('heading',{name:'Adaugă termen',exact:true}).waitFor();
  assert.equal(await romanian.locator('#inp-expiry').inputValue(),'');
  await romanian.goto(base+'/documents');
  await romanian.getByRole('button',{name:'Mai târziu',exact:true}).click();
  await romanian.reload();
  await romanian.locator('.ep-documents').waitFor();
  await romanian.evaluate(()=>{for(const key of Object.keys(localStorage))if(key.startsWith('duevo-first-steps-'))localStorage.removeItem(key)});
  await romanian.reload();
  await romanian.getByRole('button',{name:/Act personal/}).click();
  await romanian.locator('.ep-type-grid button').first().click();
  await romanian.locator('#inp-series').fill('XB 123456');
  await romanian.getByRole('button',{name:'Salvează în dosar',exact:true}).click();
  await romanian.getByRole('heading',{name:'Primul act este salvat.',exact:true}).waitFor();
  await romanian.getByRole('button',{name:'Trimite email de test',exact:true}).click();
  await romanian.getByRole('status').filter({hasText:'Inbox'}).waitFor();
  assert.equal(ro.tests,1);
  await romanian.goto(base+'/documents');
  await romanian.locator('.ep-documents').waitFor();
  assert.equal(ro.docs.length,1);
  assert.deepEqual(ro.errors,[]);

  console.log('PASS: English signup, navigation, four starter actions, real-date entry, first-save reminder status, subscription-only and skipped wallets, both themes at three widths, and Romanian first steps.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
