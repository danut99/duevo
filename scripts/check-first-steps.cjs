const {chromium}=require('C:/Users/Danut/.codex/dragon-preview-tools/node_modules/playwright');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');

process.loadEnvFile('.env.local');
const origin=process.env.VITE_SUPABASE_URL;
const ref=new URL(origin).hostname.split('.')[0];
const uid='11111111-1111-4111-8111-111111111111';
const wallet='22222222-2222-4222-8222-222222222222';
const base=process.env.TEST_APP_URL||'http://127.0.0.1:5184';

async function fixture(page,language,{signedIn=true,subscriptions=[],country='RO'}={}){
 const docs=[],errors=[],vehicles=[],revisions=[];
 const profiles=[{id:wallet,user_id:uid,name:language==='ro'?'Eu':'Me',is_default:true}];
 const user={id:uid,email:'fixture@example.test',aud:'authenticated',role:'authenticated',user_metadata:{duevo_language:language,duevo_country:country}};
 const expiry=Math.floor(Date.now()/1000)+3600;
 const token=['{"alg":"HS256","typ":"JWT"}',JSON.stringify({sub:uid,role:'authenticated',exp:expiry})].map(value=>Buffer.from(value).toString('base64url')).join('.')+'.fixture';
 const session={access_token:token,refresh_token:'fixture',expires_at:expiry,expires_in:3600,token_type:'bearer',user};
 const state={docs,errors,vehicles,subscriptions,tests:0,signups:0,emailEnabled:true};
 page.setDefaultTimeout(12000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('https://fonts.googleapis.com/**',route=>route.abort());
 await page.addInitScript(({language,ref,session,signedIn,country})=>{
  localStorage.setItem('duevo-language',language);
  localStorage.setItem('duevo-country',country);
  if(signedIn)localStorage.setItem('sb-'+ref+'-auth-token',JSON.stringify(session));
 },{language,ref,session,signedIn,country});
 await page.route(origin+'/**',async route=>{
  const request=route.request(),url=new URL(request.url());
  const post=request.method()==='POST';
  let response=[];
  if(url.pathname==='/auth/v1/settings')response={mailer_autoconfirm:true};
  else if(url.pathname==='/auth/v1/signup'){state.signups++;response=session;}
  else if(url.pathname==='/auth/v1/user')response=user;
  else if(url.pathname.endsWith('/wallet_profiles')){
   if(post){
    response={...request.postDataJSON(),id:randomUUID(),is_default:false};
    profiles.push(response);
   }else if(request.method()==='PATCH'){
    response=profiles.find(profile=>'eq.'+profile.id===url.searchParams.get('id'));
    Object.assign(response,request.postDataJSON());
   }else response=profiles;
  }
  else if(url.pathname.endsWith('/rpc/ensure_wallet_profile'))response=wallet;
  else if(url.pathname.endsWith('/vehicles')){
   if(post){
    response={...request.postDataJSON(),id:randomUUID()};
    vehicles.push(response);
   }else response=vehicles;
  }else if(url.pathname.endsWith('/rpc/renew_document')){
   const {document_id,expected_version,new_expiry}=request.postDataJSON();
   response=docs.find(doc=>doc.id===document_id);
   assert.equal(response.version,expected_version);
   revisions.push({id:randomUUID(),expires:response.expires,renewed_at:new Date().toISOString()});
   Object.assign(response,{expires:new_expiry,version:response.version+1});
  }else if(url.pathname.endsWith('/document_revisions'))response=revisions;
  else if(url.pathname.endsWith('/documents')){
   if(post){
    response={...request.postDataJSON(),version:1};
    docs.push(response);
   }else if(request.method()==='PATCH'){
    response=docs.find(doc=>'eq.'+doc.id===url.searchParams.get('id'));
    Object.assign(response,request.postDataJSON(),{version:response.version+1});
   }else if(url.searchParams.get('limit')!=='0')response=docs;
  }else if(url.pathname.endsWith('/subscriptions')){
   const id=url.searchParams.get('id')?.slice(3);
   if(post){
    response={...request.postDataJSON(),id:randomUUID()};
    subscriptions.push(response);
   }else if(request.method()==='PATCH'){
    response=subscriptions.find(item=>item.id===id);
    Object.assign(response,request.postDataJSON());
   }else response=id?subscriptions.filter(item=>item.id===id):subscriptions;
  }else if(url.pathname.endsWith('/rpc/save_email_preferences')){
   state.emailEnabled=request.postDataJSON().want_enabled;
  }else if(url.pathname==='/functions/v1/email'){
   if(request.postDataJSON().action==='test'){
    state.tests++;
    state.testRetryAt=new Date(Date.now()+15*60000).toISOString();
    response={accepted:true,retryAt:state.testRetryAt};
   }else response={configured:true,verified:true,email:user.email,lastRun:new Date().toISOString(),preferences:{enabled:state.emailEnabled,hour:9,timezone:'UTC'},testRetryAt:state.testRetryAt||null};
  }else if(url.pathname==='/functions/v1/push')response={configured:false,scheduleReady:false,publicKey:null};
  await route.fulfill({json:response});
 });
 return state;
}

(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try {
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:360,height:640}});
  const english=await fixture(page,'en',{signedIn:false});
  await page.goto(base+'/en/');
  await page.getByRole('link',{name:'Create account with email',exact:true}).click();
  await page.waitForURL('**/register');
  await page.getByLabel('Email address',{exact:true}).fill('fixture@example.test');
  await page.getByLabel('Password',{exact:true}).fill('FixturePassword123!');
  await page.getByRole('button',{name:'Create account with email',exact:true}).click();
  const welcome=page.getByRole('heading',{name:'Welcome to Rivse',exact:true});
  await welcome.waitFor();
  assert.equal(new URL(page.url()).pathname,'/overview');
  assert.equal(english.signups,1);
  assert(await page.getByText('Get an email or device notification before an expiry or deadline.').isVisible());
  assert(await page.getByRole('button',{name:/Subscription.*free trials/}).isVisible());

  for(const theme of ['obsidian','carbon']){
   await page.evaluate(theme=>localStorage.setItem('expiry-pocket-theme',theme),theme);
   await page.reload();
   await welcome.waitFor();
   for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:width<600?640:900});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'first steps overflow at '+width+' in '+theme);
    if(width<600)assert(await page.evaluate(()=>document.querySelector('.du-start-explore').getBoundingClientRect().bottom<=document.querySelector('.ep-bottom-nav').getBoundingClientRect().top),'Explore dashboard sits under the navigation');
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
  await page.locator('.ep-type-grid').getByRole('button',{name:/RCA insurance/}).click();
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

  const international=await browser.newPage({serviceWorkers:'block'});
  const internationalState=await fixture(international,'en',{country:'OTHER'});
  await international.goto(base+'/documents/new?category=Vehicles&onboarding=1');
  const types=international.locator('.ep-type-grid');
  await types.getByRole('button',{name:/Third-party vehicle insurance/}).waitFor();
  assert.equal(await types.getByRole('button',{name:/RCA insurance/}).count(),0);
  await types.getByRole('button',{name:/^Vehicle inspection/}).click();
  assert.equal(await international.locator('#inp-title').inputValue(),'Vehicle inspection');
  await international.locator('#inp-expiry').fill(due.toLocaleDateString('sv-SE'));
  await international.getByRole('button',{name:'Save document',exact:true}).click();
  await international.getByRole('dialog').getByRole('button',{name:'Edit document',exact:true}).click();
  await international.locator('.ep-selected-type').getByText('Vehicle inspection',{exact:true}).waitFor();
  assert.deepEqual(internationalState.errors,[]);

  const subscriptions=await browser.newPage({serviceWorkers:'block',locale:'en-GB',viewport:{width:390,height:700}});
  const subscriptionState=await fixture(subscriptions,'en',{country:'OTHER'});
  await subscriptions.goto(base+'/app');
  await subscriptions.getByRole('heading',{name:'Welcome to Rivse',exact:true}).waitFor();
  await subscriptions.getByRole('button',{name:/^Subscription/}).click();
  const form=subscriptions.locator('.du-sub-form');
  await form.getByRole('button',{name:'Add free trial',exact:true}).waitFor();
  assert.equal(await form.locator('[name=management_url]').isVisible(),false);
  assert.equal(await form.locator('.ep-form-disclosure[open]').count(),0);
  assert.equal(await form.locator('[name=currency]').inputValue(),'GBP');
  assert(await subscriptions.evaluate(()=>document.querySelector('.du-sub-form [name=name]').getBoundingClientRect().bottom<document.querySelector('.ep-bottom-nav').getBoundingClientRect().top),'the service field must be above the mobile navigation');
  const suggestions=form.locator('.du-service-suggestions');
  await suggestions.locator('summary').click();
  assert.equal(await suggestions.getByRole('button').count(),8);
  for(const name of ['Digi','Orange','Vodafone','YOXO','Max']){
   assert.equal(await suggestions.getByRole('button',{name,exact:true}).count(),0);
  }
  const service=form.getByLabel('Service',{exact:true});
  await suggestions.getByRole('button',{name:'HBO Max',exact:true}).click();
  assert.equal(await service.inputValue(),'HBO Max');
  await service.fill('YOXO');
  await form.locator('[name=amount]').fill('8');
  await form.getByRole('button',{name:'Add free trial',exact:true}).click();
  assert.equal(await service.inputValue(),'YOXO');
  assert.equal(await form.locator('[name=amount]').inputValue(),'8');
  await form.getByRole('button',{name:'Add subscription',exact:true}).click();
  await form.getByLabel('Next payment',{exact:true}).fill(due.toLocaleDateString('sv-SE'));
  await form.getByLabel('Payment frequency',{exact:true}).selectOption('custom');
  await form.getByLabel('Payment interval (months)',{exact:true}).fill('5');
  await form.getByRole('button',{name:'Save',exact:true}).click();
  await subscriptions.locator('.du-sub-list').getByText('YOXO',{exact:true}).waitFor();
  assert.equal(new URL(subscriptions.url()).searchParams.has('add'),false);
  assert.equal(subscriptionState.subscriptions.length,1);
  assert.equal(subscriptionState.subscriptions[0].currency,'GBP');
  assert.equal(subscriptionState.subscriptions[0].interval_months,5);
  assert.equal(subscriptionState.docs.length,0);
  await subscriptions.goto(base+'/overview');
  await subscriptions.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
  await subscriptions.locator('.du-sub-summary').getByText('YOXO',{exact:true}).waitFor();
  await subscriptions.goto(base+'/documents?category=Subscriptions');
  await subscriptions.getByRole('button',{name:'Edit YOXO',exact:true}).click();
  assert.equal(await form.getByLabel('Payment frequency',{exact:true}).inputValue(),'custom');
  assert.equal(await form.getByLabel('Payment interval (months)',{exact:true}).inputValue(),'5');
  await form.getByRole('button',{name:'Cancel',exact:true}).click();
  await subscriptions.getByRole('button',{name:'Add free trial',exact:true}).click();
  await form.getByRole('heading',{name:'New free trial',exact:true}).waitFor();
  for(const width of [320,390,1440]){
   await subscriptions.setViewportSize({width,height:900});
   assert(await subscriptions.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'trial form overflow at '+width);
  }
  await service.fill('Demo trial');
  await form.getByLabel('Trial ends',{exact:true}).fill(due.toLocaleDateString('sv-SE'));
  const cancelBy=new Date(due);
  cancelBy.setDate(cancelBy.getDate()-1);
  const cancelInput=form.getByLabel('Cancel by (optional)',{exact:true});
  assert(await cancelInput.isVisible());
  await cancelInput.fill(cancelBy.toLocaleDateString('sv-SE'));
  await form.getByLabel('Payment frequency',{exact:true}).selectOption({label:'Annually'});
  await form.getByText('Details and reminders',{exact:false}).first().click();
  await form.getByLabel('First charge amount',{exact:true}).fill('12.99');
  await form.locator('[name=billing_channel]').selectOption('apple');
  await form.getByRole('button',{name:'Save',exact:true}).click();
  await subscriptions.locator('.du-sub-saved').getByText(/First reminder:/).waitFor();
  const trial=subscriptionState.subscriptions.find(item=>item.name==='Demo trial');
  assert.deepEqual(trial.reminder_days,[3,1]);
  assert.equal(trial.cancel_by,cancelBy.toLocaleDateString('sv-SE'));
  assert.equal(trial.next_date,due.toLocaleDateString('sv-SE'));
  assert.equal(trial.interval_months,12);
  await subscriptions.locator('.du-sub-upcoming').getByRole('button',{name:'7 days',exact:true}).click();
  await subscriptions.locator('.du-sub-upcoming').getByText('Demo trial',{exact:false}).waitFor();
  const trialCard=subscriptions.locator('#subscription-'+trial.id);
  const recurringCard=subscriptions.locator('.du-sub-list article').filter({hasText:'YOXO'});
  const trialCharge=subscriptions.locator('.du-sub-upcoming li').filter({hasText:'Demo trial'});
  const walletAttention=subscriptions.locator('.ep-documents-priority');
  await trialCard.getByText('Free trial',{exact:true}).waitFor();
  await trialCard.getByText('Reminder set · 3 days and 1 day before',{exact:true}).waitFor();
  await trialCard.getByText(/Next reminder:.*by email/).waitFor();
  await trialCharge.getByText('Free trial',{exact:true}).waitFor();
  await trialCharge.getByText('First charge',{exact:true}).waitFor();
  assert.equal(await trialCard.locator('.du-sub-trial-deadline time').getAttribute('datetime'),trial.cancel_by);
  assert.equal(await recurringCard.locator('.du-trial-badge').count(),0);
  await subscriptions.getByRole('heading',{name:'My documents',exact:true}).waitFor();
  await subscriptions.getByRole('heading',{name:'Your folders',exact:true}).waitFor();
  await walletAttention.getByRole('heading',{name:'Needs attention now',exact:true}).waitFor();
  const height=card=>card.evaluate(element=>element.getBoundingClientRect().height);
  const collapsedTrialHeight=await height(trialCard);
  const recurringHeight=await height(recurringCard);
  await trialCard.locator('.du-sub-manage summary').click();
  assert((await height(trialCard))>collapsedTrialHeight);
  assert.equal(await height(recurringCard),recurringHeight,'opening a trial must not stretch the adjacent card');
  await subscriptions.getByRole('link',{name:'My documents',exact:true}).click();
  await walletAttention.getByRole('heading',{name:'Needs attention now',exact:true}).waitFor();
  await walletAttention.getByText('Demo trial',{exact:true}).waitFor();
  await walletAttention.getByText(/Next reminder:.*by email/).waitFor();
  assert.equal(await walletAttention.locator('time').getAttribute('datetime'),trial.cancel_by);
  await walletAttention.getByRole('button',{name:'View subscription',exact:true}).click();
  await trialCard.locator('.du-sub-manage[open]').waitFor();
  const futureDeadline=new Date(due);
  futureDeadline.setDate(futureDeadline.getDate()+3);
  const appointment={
   id:randomUUID(),user_id:uid,profile_id:wallet,name:'Upcoming appointment',category:'Personal',entry_type:'other',
   expires:futureDeadline.toLocaleDateString('sv-SE'),event_time:'10:30:00',reference:'',days:1,reminder_days:[1],notes:'',
  };
  subscriptionState.docs.push(appointment);
  await subscriptions.goto(base+'/overview');
  const dashboardAttention=subscriptions.locator('.ov-attention');
  await dashboardAttention.getByRole('heading',{name:'Needs attention now',exact:true}).waitFor();
  await dashboardAttention.getByRole('heading',{name:'Demo trial',exact:true}).waitFor();
  assert.equal(await dashboardAttention.locator('time').getAttribute('datetime'),trial.cancel_by);
  const dashboardTrial=dashboardAttention.locator('.du-trial-card');
  await dashboardTrial.getByText(/Next reminder:.*by email/).waitFor();
  const nextDeadline=subscriptions.locator('.ov-next .ov-next-card');
  const nextDeadlineHeight=await height(nextDeadline);
  assert(Math.abs(await height(dashboardTrial)-nextDeadlineHeight)<=1,'side-by-side dashboard cards must have equal height');
  await subscriptions.setViewportSize({width:390,height:900});
  assert(await height(dashboardTrial)<await height(nextDeadline),'the trial card should stay compact on mobile');

  futureDeadline.setDate(futureDeadline.getDate()-2);
  appointment.expires=futureDeadline.toLocaleDateString('sv-SE');
  await subscriptions.setViewportSize({width:1440,height:900});
  await subscriptions.reload();
  const attentionDeadline=dashboardAttention.locator('.ov-attention-card');
  await attentionDeadline.getByRole('heading',{name:appointment.name,exact:true}).waitFor();
  assert(Math.abs(await height(nextDeadline)-nextDeadlineHeight)<=1,'a stack of attention cards must not stretch the next deadline');
  assert(Math.abs((await nextDeadline.boundingBox()).y-(await dashboardTrial.boundingBox()).y)<=1,'dashboard cards should align at the top');
  for(const width of [1440,390]){
   await subscriptions.setViewportSize({width,height:900});
   for(const card of [attentionDeadline,nextDeadline]){
    const time=card.locator('.ov-next-date time');
    assert.equal(await time.getAttribute('datetime'),appointment.expires+'T10:30');
    assert.match(await time.innerText(),/ · 10:30$/);
   }
  }
  await dashboardAttention.getByRole('button',{name:'View subscription',exact:true}).click();
  await subscriptions.getByRole('link',{name:'Reminders',exact:true}).click();
  await subscriptions.getByRole('heading',{name:'Subscription reminders',exact:true}).waitFor();
  const trialReminder=subscriptions.locator('.du-alert-subscription').filter({hasText:'Demo trial'});
  await trialReminder.getByText(/Next reminder:.*by email/).waitFor();
  const emailSwitch=subscriptions.getByRole('switch',{name:'Email alerts',exact:true});
  await emailSwitch.click();
  await trialReminder.getByText('Turn on email or push notifications to receive your reminder.',{exact:true}).waitFor();
  await emailSwitch.click();
  await trialReminder.getByText(/Next reminder:.*by email/).waitFor();
  await trialReminder.getByRole('button',{name:'View subscription',exact:true}).click();
  const apple=trialCard.getByRole('link',{name:'Apple App Store',exact:true});
  await apple.waitFor();
  assert.equal(await apple.getAttribute('href'),'https://account.apple.com/account/manage/section/subscriptions');
  subscriptions.once('dialog',dialog=>dialog.accept());
  await trialCard.getByRole('button',{name:'I cancelled with the provider',exact:true}).click();
  await trialCard.getByText('Marked cancelled in Rivse',{exact:true}).waitFor();
  assert(trial.cancelled_at);
  assert.equal(await trialCard.locator('.du-trial-badge').count(),0);
  assert.equal(await subscriptions.locator('.du-sub-upcoming').getByText('Demo trial',{exact:false}).count(),0);
  await subscriptions.getByRole('link',{name:'Dashboard',exact:true}).click();
  await subscriptions.locator('.ov-next').getByRole('heading',{name:'Upcoming appointment',exact:true}).waitFor();
  assert.equal(await subscriptions.locator('.ov-trial-list').count(),0);
  await subscriptions.getByRole('link',{name:'My documents',exact:true}).click();
  await subscriptions.getByRole('heading',{name:'My documents',exact:true}).waitFor();
  assert.equal(await walletAttention.locator('.du-trial-card').count(),0);
  await subscriptions.getByRole('link',{name:'Reminders',exact:true}).click();
  await subscriptions.getByRole('heading',{name:'Subscription reminders',exact:true}).waitFor();
  assert.equal(await trialReminder.count(),0);
  assert.deepEqual(subscriptionState.errors,[]);

  const skipped=await browser.newPage({serviceWorkers:'block'});
  await fixture(skipped,'en');
  await skipped.goto(base+'/overview');
  await skipped.getByRole('button',{name:'Explore dashboard',exact:true}).click();
  await skipped.getByRole('heading',{name:'No document deadlines yet',exact:true}).waitFor();
  await skipped.reload();
  await skipped.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();

  const romanian=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ro-RO',timezoneId:'Europe/Bucharest'});
  const ro=await fixture(romanian,'ro',{signedIn:false});
  await romanian.goto(base+'/register');
  await romanian.getByLabel('Adresa de email',{exact:true}).fill('fixture@example.test');
  await romanian.getByLabel('Parola',{exact:true}).fill('FixturePassword123!');
  await romanian.locator('form button[type=submit]').click();
  await romanian.getByRole('heading',{name:'Bine ai venit în Rivse',exact:true}).waitFor();
  assert.equal(ro.signups,1);
  await romanian.screenshot({path:'outputs/usability-account-welcome-mobile.png'});
  await romanian.goto(base+'/documents?category=Vehicles');
  await romanian.getByRole('button',{name:'Adaugă mașină',exact:true}).waitFor();
  await romanian.goto(base+'/documents');
  await romanian.getByRole('button',{name:/Adaugă un act auto/}).click();
  await romanian.locator('.ep-type-grid button').first().click();
  assert.equal(await romanian.locator('#inp-expiry').inputValue(),'');
  assert.equal(await romanian.locator('#vehicle-choice').inputValue(),'');
  assert.equal(await romanian.getByRole('button',{name:'Salvează mașina',exact:true}).count(),0);
  assert(await romanian.getByLabel('Mașină (opțional)',{exact:true}).isVisible());
  await romanian.getByRole('button',{name:'Adaugă o mașină',exact:true}).click();
  await romanian.getByRole('button',{name:'Salvează mașina',exact:true}).waitFor();
  await romanian.goto(base+'/documents');
  await romanian.getByRole('button',{name:/Adaugă un termen/}).click();
  await romanian.getByRole('heading',{name:'Adaugă termen',exact:true}).waitFor();
  assert.equal(await romanian.locator('#inp-expiry').inputValue(),'');
  await romanian.goto(base+'/documents');
  await romanian.getByRole('button',{name:'Explorează contul',exact:true}).click();
  await romanian.reload();
  await romanian.locator('.ep-documents').waitFor();
  await romanian.evaluate(()=>{for(const key of Object.keys(localStorage))if(key.startsWith('duevo-first-steps-'))localStorage.removeItem(key)});
  await romanian.reload();
  await romanian.getByRole('button',{name:/Adaugă un act personal/}).click();
  await romanian.locator('.ep-type-grid button').first().click();
  assert.equal(await romanian.locator('#inp-expiry').inputValue(),'');
  assert.equal(await romanian.locator('#inp-issue').inputValue(),'');
  assert.equal(await romanian.locator('#inp-issue').isVisible(),false);
  await romanian.getByText('Detalii opționale',{exact:true}).click();
  await romanian.locator('#inp-series').fill('XB 123456');
  await romanian.locator('#inp-expiry').fill(due.toLocaleDateString('sv-SE'));
  await romanian.getByRole('button',{name:'Salvează actul',exact:true}).click();
  await romanian.getByText('„Carte de Identitate” a fost salvat.',{exact:true}).waitFor();
  await romanian.getByText('Testează reamintirile',{exact:true}).click();
  assert(await romanian.getByText('Dacă găsești mesajul Rivse în Spam',{exact:false}).isVisible());
  await romanian.getByRole('button',{name:'Trimite email de test',exact:true}).click();
  await romanian.getByRole('status').filter({hasText:'Emailul de test a fost trimis.'}).waitFor();
  assert(await romanian.getByRole('button',{name:/Test disponibil din/}).isDisabled());
  assert.equal(ro.tests,1);
  await romanian.goto(base+'/reminders');
  const emailSettings=romanian.locator('#email-settings');
  await romanian.getByRole('button',{name:'Setări de reamintiri',exact:true}).click();
  await romanian.waitForURL('**/reminders?settings=1');
  assert.equal(await romanian.getByRole('button',{name:'Setări de reamintiri',exact:true}).count(),0);
  await emailSettings.getByText('Dacă găsești mesajul Rivse în Spam',{exact:false}).waitFor();
  const testCooldown=emailSettings.getByRole('button',{name:/Test disponibil din/});
  await testCooldown.waitFor();
  assert(await testCooldown.isDisabled());
  await romanian.goto(base+'/documents');
  await romanian.locator('.ep-documents').waitFor();
  assert.equal(ro.docs.length,1);
  await romanian.goto(base+'/documents?category=Subscriptions');
  await romanian.locator('.du-subscriptions').getByRole('button',{name:'Adaugă perioadă de probă',exact:true}).click();
  await romanian.getByRole('heading',{name:'Perioadă de probă nouă',exact:true}).waitFor();
  await romanian.getByText('Servicii populare',{exact:true}).click();
  await romanian.locator('.du-service-suggestions').getByRole('button',{name:'YOXO',exact:true}).waitFor();
  await romanian.getByText('Servicii populare',{exact:true}).click();
  const roForm=romanian.locator('.du-sub-form');
  assert.equal(await roForm.locator('[name=currency]').inputValue(),'RON');
  await roForm.getByLabel('Serviciu',{exact:true}).fill('Probă demo');
  await roForm.getByLabel('Sfârșitul perioadei de probă',{exact:true}).fill(due.toLocaleDateString('sv-SE'));
  await roForm.getByLabel('Suma primei plăți',{exact:true}).fill('15');
  await roForm.screenshot({path:'outputs/usability-account-trial-mobile.png'});
  await roForm.getByRole('button',{name:'Salvează',exact:true}).click();
  await romanian.locator('.du-sub-saved').getByText(/Prima reamintire:/).waitFor();
  assert.equal(ro.subscriptions.length,1);
  await romanian.getByRole('link',{name:'Actele mele',exact:true}).click();
  const roPriority=romanian.locator('.ep-documents-priority');
  await roPriority.getByRole('button',{name:'Arată Probă demo',exact:true}).click();
  const roTrialSlide=roPriority.locator('.ep-expiry-slide[aria-hidden=false]');
  await roTrialSlide.getByText('Probă demo',{exact:true}).waitFor();
  assert.equal(await roTrialSlide.locator('time').getAttribute('datetime'),ro.subscriptions[0].trial_ends_on);
  await romanian.getByRole('link',{name:'Rezumat',exact:true}).click();
  const roAttention=romanian.locator('.ov-attention');
  await roAttention.getByRole('heading',{name:'De urmărit acum',exact:true}).waitFor();
  await roAttention.getByRole('heading',{name:'Probă demo',exact:true}).waitFor();
  assert.equal(await roAttention.locator('.ov-trial-list time').getAttribute('datetime'),ro.subscriptions[0].trial_ends_on);
  await romanian.goto(base+'/documents?category=Vehicles');
  await romanian.getByRole('button',{name:'Adaugă mașină',exact:true}).click();
  await romanian.getByLabel('Număr de înmatriculare',{exact:true}).fill('B 123 QA');
  const vehicleForm=romanian.locator('.ep-vehicle-create');
  assert.equal(await vehicleForm.getByLabel('Nume mașină (opțional)',{exact:true}).isVisible(),false);
  await vehicleForm.getByText('Detalii opționale',{exact:true}).click();
  await vehicleForm.getByLabel('Serie de șasiu (VIN, opțional)',{exact:true}).fill('WVWZZZ1JZXW000001');
  await vehicleForm.getByRole('button',{name:'Salvează mașina',exact:true}).click();
  await romanian.getByRole('button',{name:'Adaugă document - B 123 QA',exact:true}).waitFor();
  await romanian.reload();
  await romanian.getByText(/VIN:.*WVWZZZ1JZXW000001/).waitFor();
  await romanian.getByRole('button',{name:'Adaugă document - B 123 QA',exact:true}).click();
  await romanian.locator('.ep-type-grid').getByRole('button',{name:/Asigurare RCA/}).click();
  assert.equal(await romanian.locator('#vehicle-choice').inputValue(),ro.vehicles[0].id);
  await romanian.getByLabel('Data expirării',{exact:true}).fill(due.toLocaleDateString('sv-SE'));
  for(const width of [320,390,430]){
   await romanian.setViewportSize({width,height:700});
   assert(await romanian.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile vehicle form overflow at '+width);
   if(width===390)await romanian.locator('.ep-editor').screenshot({path:'outputs/usability-account-document-mobile.png'});
  }
  await romanian.getByRole('button',{name:'Salvează în dosar',exact:true}).click();
  const rca=romanian.getByRole('dialog');
  await rca.getByRole('heading',{name:'Asigurare RCA',exact:true}).waitFor();
  assert.equal(ro.docs[1].vehicle_id,ro.vehicles[0].id);
  await rca.getByRole('button',{name:'Marchează reînnoit',exact:true}).click();
  const renewed=new Date(due);
  renewed.setFullYear(renewed.getFullYear()+1);
  await rca.getByLabel('Noua dată de expirare',{exact:true}).fill(renewed.toLocaleDateString('sv-SE'));
  await rca.getByRole('button',{name:'Confirmă reînnoirea',exact:true}).click();
  await rca.getByText('Data nouă a fost salvată.',{exact:true}).waitFor();
  assert.equal(ro.docs[1].expires,renewed.toLocaleDateString('sv-SE'));
  await rca.getByRole('button',{name:'Înapoi',exact:true}).click();

  await romanian.locator('.ep-global-add').click();
  await romanian.locator('.ep-category-toggle').getByRole('button',{name:'Personal & ID',exact:true}).click();
  await romanian.locator('.ep-type-grid').getByRole('button',{name:/Termen sau programare/}).click();
  await romanian.getByLabel('Nume',{exact:true}).fill('Programare de test');
  await romanian.getByLabel('Data termenului',{exact:true}).fill(due.toLocaleDateString('sv-SE'));
  await romanian.locator('.ep-editor-form summary').filter({hasText:'Reamintiri'}).click();
  assert(await romanian.getByRole('checkbox',{name:'În ziua termenului',exact:true}).isVisible());
  await romanian.getByText('Detalii opționale',{exact:true}).click();
  await romanian.getByLabel('Ora (opțional)',{exact:true}).fill('14:30');
  await romanian.getByRole('checkbox',{name:'Cu o oră',exact:true}).click();
  await romanian.getByRole('button',{name:'Salvează în dosar',exact:true}).click();
  const term=romanian.getByRole('dialog');
  await term.getByRole('heading',{name:'Programare de test',exact:true}).waitFor();
  assert.equal(ro.docs[2].event_time,'14:30');
  assert.deepEqual(ro.docs[2].event_reminder_minutes,[60]);
  await term.getByRole('button',{name:'Am rezolvat',exact:true}).click();
  await term.getByText('FINALIZAT',{exact:true}).waitFor();
  assert(ro.docs[2].completed_at);
  await term.getByRole('button',{name:'Înapoi',exact:true}).click();

  const account=romanian.getByLabel('Meniul contului',{exact:true});
  const profile=romanian.locator('.ep-profile-picker');
  await account.click();
  await profile.locator('summary').click();
  await profile.getByRole('button',{name:'Adaugă profil',exact:true}).click();
  await profile.getByLabel('Noul profil',{exact:true}).fill('Familie');
  await profile.getByRole('button',{name:'Salvează',exact:true}).click();
  await romanian.locator('.ep-active-wallet').getByText('Familie',{exact:true}).waitFor();
  await romanian.reload();
  await romanian.locator('.ep-active-wallet').getByText('Familie',{exact:true}).waitFor();
  assert.equal(await romanian.getByText('Asigurare RCA',{exact:true}).count(),0);
  assert.deepEqual(ro.errors,[]);

  console.log('PASS: Romanian and English signup, starter actions, editable reminders, subscriptions and trials, optional details, vehicle creation and association, document renewal, and desktop/mobile layouts.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
