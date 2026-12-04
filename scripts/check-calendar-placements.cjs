const {chromium}=require('C:/Users/Danut/.codex/dragon-preview-tools/node_modules/playwright');const assert=require('node:assert/strict');const fs=require('node:fs/promises');
process.loadEnvFile('.env.local');
const origin=process.env.VITE_SUPABASE_URL,ref=new URL(origin).hostname.split('.')[0];
const uid='11111111-1111-4111-8111-111111111111',profileId='22222222-2222-4222-8222-222222222222';
const user={id:uid,email:'fixture@example.test',aud:'authenticated',role:'authenticated',user_metadata:{full_name:'Andrei',duevo_language:'ro',duevo_country:'RO'}};
const accessToken=[Buffer.from('{"alg":"HS256"}').toString('base64url'),Buffer.from(JSON.stringify({sub:uid,exp:2000000000})).toString('base64url'),'fixture'].join('.');
const base=process.env.TEST_APP_URL||'http://127.0.0.1:5174';
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{const p=await b.newPage({serviceWorkers:'block',acceptDownloads:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));let docs=[{id:'rca',name:'Asigurare RCA',category:'Vehicles',reference:'B 123 ABC',expires:'2027-12-12',days:30,reminder_days:[30,7],version:1,notes:''},{id:'ci',name:'Carte de Identitate',category:'Personal',reference:'',expires:'2028-06-10',days:14,version:1,notes:''}];
docs=docs.map(doc=>({...doc,user_id:uid,profile_id:profileId}));
await p.addInitScript(({key,session})=>{
 localStorage.setItem('expiry-pocket-theme','carbon');
 localStorage.setItem('duevo-language','ro');
 localStorage.setItem('duevo-country','RO');
 localStorage.setItem(key,JSON.stringify(session));
},{key:`sb-${ref}-auth-token`,session:{access_token:accessToken,refresh_token:'fixture',expires_at:2000000000,token_type:'bearer',user}});
await p.route(origin+'/**',async route=>{
 const {pathname,searchParams}=new URL(route.request().url());
 let data=[];
 if(pathname==='/auth/v1/user')data=user;
 else if(pathname.endsWith('/rpc/ensure_wallet_profile'))data=profileId;
 else if(pathname.endsWith('/wallet_profiles'))data=[{id:profileId,user_id:uid,name:'Andrei',is_default:true}];
 else if(pathname.endsWith('/documents')&&searchParams.get('limit')!=='0')data=docs;
 else if(pathname.startsWith('/functions/v1/'))data={configured:false};
 await route.fulfill({json:data});
});
for(const path of ['/documents','/overview','/reminders']){
await p.goto(base+path);const card=p.getByRole('region',{name:'Export în calendar'});await card.waitFor();const button=card.getByRole('button',{name:'Exportă',exact:true});await button.waitFor({state:'visible'});assert.equal(await p.getByRole('button',{name:'Exportă',exact:true}).count(),1);
for(const width of [320,390,1440]){await p.setViewportSize({width,height:1000});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' overflow '+width);await card.scrollIntoViewIfNeeded();assert((await card.boundingBox()).height<105,'Banner not compact at '+width);}
const [download]=await Promise.all([p.waitForEvent('download'),button.click()]);assert.equal(download.suggestedFilename(),'rivse.ics');const content=await fs.readFile(await download.path(),'utf8');assert.equal((content.match(/BEGIN:VEVENT/g)||[]).length,2);assert(content.includes('UID:rca@expirypocket'));assert(content.includes('UID:ci@expirypocket'));assert(content.includes('TRIGGER:-P7D'));
await p.setViewportSize({width:390,height:900});await p.screenshot({path:'outputs/calendar-export-'+path.slice(1)+'-light.png',fullPage:false});
await p.getByRole('switch',{name:'Mod întunecat'}).click();await p.screenshot({path:'outputs/calendar-export-'+path.slice(1)+'-dark.png',fullPage:false});
console.log('PASS visible export and valid ICS:',path);
}
docs=[];await p.goto(base+'/overview');await p.locator('.du-first-steps').getByRole('button',{name:'Mai târziu',exact:true}).click();assert(await p.getByRole('button',{name:'Exportă',exact:true}).isDisabled());assert.deepEqual(errors,[]);console.log('PASS: all three placements, no duplicates, valid download, alarm lead times, empty state and no overflow at 320–1440px.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
