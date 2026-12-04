import assert from 'node:assert/strict';
import nodemailer from 'npm:nodemailer@10.6.1';
Deno.test('email authenticates callers, restricts recipients, rate limits tests and cancels stale documents',async()=>{
 const originalServe=Deno.serve,originalFetch=globalThis.fetch,originalTransport=nodemailer.createTransport;
 for(const [key,value] of Object.entries({SUPABASE_URL:'https://supabase.test',SUPABASE_SERVICE_ROLE_KEY:'test-key',GMAIL_APP_PASSWORD:'test-password',EMAIL_CRON_SECRET:'a'.repeat(64)}))Deno.env.set(key,value);
 let handler:(req:Request)=>Promise<Response>,verified=true,rateLimited=false,enabled=true,stale=false,smtpFailure=false,language='ro',digest:'none'|'due'|'missing'|'nothing'='none';
 const retryAt='2026-12-04T10:15:00Z';
 const digestResults:number[]=[];
 const sent:Record<string,unknown>[]=[],results:number[]=[];
 Object.defineProperty(Deno,'serve',{configurable:true,value:(fn:typeof handler)=>{handler=fn;return {}}});
 nodemailer.createTransport=()=>({sendMail:async(mail:Record<string,unknown>)=>{if(smtpFailure)throw Error('SMTP unavailable');sent.push(mail);return {accepted:[mail.to]}}}) as never;
 const user=()=>({id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'owner@example.test',user_metadata:{duevo_language:language},email_confirmed_at:verified?new Date().toISOString():null});
 globalThis.fetch=async(input,init)=>{
  const req=new Request(input,init),url=new URL(req.url);const raw=await req.text(),body=raw?JSON.parse(raw):null;
  let response:unknown=[];
  if(url.pathname==='/auth/v1/user'){if(req.headers.get('authorization')!=='Bearer valid-user')return Response.json({message:'Invalid'},{status:401});response=user()}
  else if(url.pathname.startsWith('/auth/v1/admin/users/'))response={user:user()};
  else if(url.pathname==='/rest/v1/email_preferences'){
   assert.equal(url.searchParams.get('user_id'),'eq.'+user().id);
   response={enabled,hour:9,timezone:'UTC'};
  }
  else if(url.pathname==='/rest/v1/rpc/email_test_status'){
   assert.equal(body.account_id,user().id);
   response={allowed:enabled&&!rateLimited,retryAt:enabled&&(rateLimited||body.reserve)?retryAt:null};
  }
  else if(url.pathname==='/rest/v1/rpc/email_health')response={lastRun:new Date().toISOString()};
  else if(url.pathname==='/rest/v1/rpc/claim_email_deliveries')response=[{id:'delivery',lease_token:'lease',document_id:'doc',user_id:user().id,document_version:2,lead:7}];
  else if(url.pathname==='/rest/v1/documents')response={id:'doc',name:'RCA',expires:'2026-12-01',reminder_version:stale?3:2};
  else if(url.pathname==='/rest/v1/email_deliveries')response={status:'sending',lease_token:'lease'};
  else if(url.pathname==='/rest/v1/rpc/finish_email_delivery')results.push(body.result_code);
  else if(url.pathname==='/rest/v1/rpc/claim_business_digests'){if(digest==='missing')return Response.json({code:'PGRST202',message:'missing'},{status:404});response=digest==='none'?[]:[{id:'digest',lease_token:'lease-b',user_id:user().id,local_date:'2026-12-02'}]}
  else if(url.pathname==='/rest/v1/business_profiles')response={name:'Service Nord',digest_enabled:true,lead_days:[7,1]};
  else if(url.pathname==='/rest/v1/business_records')response=digest==='nothing'?[{client_id:'c1',vehicle_id:null,kind:'RCA',label:'',due_date:'2026-12-05',status:'open'}]:[{client_id:'c1',vehicle_id:'v1',kind:'RCA',label:'',due_date:'2026-12-09',status:'open'},{client_id:'c2',vehicle_id:null,kind:'OTHER',label:'Schimb anvelope',due_date:'2026-12-03',status:'contacted'},{client_id:'c1',vehicle_id:'v1',kind:'ITP',label:'',due_date:'2026-11-20',status:'open'}];
  else if(url.pathname==='/rest/v1/business_clients'){assert.equal(url.searchParams.get('user_id'),'eq.'+user().id);response=[{id:'c1',name:'Ion <Pop>'},{id:'c2',name:'Ana'}]}
  else if(url.pathname==='/rest/v1/business_vehicles')response=[{id:'v1',plate:'B 123 ABC'}];
  else if(url.pathname==='/rest/v1/rpc/finish_business_digest')digestResults.push(body.result_code);
  else throw Error('Unexpected path '+url.pathname);
  return Response.json(response);
 };
 try{
  await import('./index.ts');
  const request=(body:unknown,headers:Record<string,string>={})=>handler!(new Request('https://app.test/email',{method:'POST',headers,body:JSON.stringify(body)}));
  assert.equal((await request({action:'config'})).status,401);
  assert.equal((await request({action:'config'},{authorization:'Bearer bad'})).status,401);
  assert.equal((await request({action:'dispatch'},{'x-cron-secret':'wrong'})).status,401);
  const auth={authorization:'Bearer valid-user'},cron={'x-cron-secret':'a'.repeat(64)};
  assert.equal((await (await request({action:'config'},auth)).json()).configured,true);
  verified=false;assert.equal((await request({action:'test'},auth)).status,403);assert.equal(sent.length,0);
  verified=true;enabled=false;assert.equal((await request({action:'test'},auth)).status,403);assert.equal(sent.length,0);
  enabled=true;const test=await request({action:'test',to:'attacker@example.test',text:'injected'},auth);
  assert.equal(test.status,200);assert.deepEqual(await test.json(),{accepted:true,retryAt});
  assert.equal(sent[0].to,'owner@example.test');assert(!String(sent[0].text).includes('injected'));
  assert.deepEqual(sent[0].from,{name:'Rivse',address:'hello.rivse@gmail.com'});
  assert(String(sent[0].html).includes('A ajuns. Suntem conectați.'));
  assert(String(sent[0].text).includes('Emailul de test a ajuns.'));
  rateLimited=true;
  const limited=await request({action:'test'},auth);
  assert.equal(limited.status,429);assert.equal((await limited.json()).retryAt,retryAt);assert.equal(sent.length,1);
  assert.equal((await (await request({action:'config'},auth)).json()).testRetryAt,retryAt);
  rateLimited=false;
  smtpFailure=true;
  const failedTest=await request({action:'test'},auth);
  assert.equal(failedTest.status,502);assert.equal((await failedTest.json()).retryAt,retryAt);
  smtpFailure=false;
  assert.equal((await (await request({action:'dispatch'},cron)).json()).accepted,1);assert.equal(results.at(-1),200);
  assert(String(sent[1].html).includes('RCA'));assert(String(sent[1].html).includes('01.12.2026'));
  assert.equal(sent[1].messageId,'<delivery@rivse.com>');
  stale=true;await request({action:'dispatch'},cron);assert.equal(results.at(-1),409);assert.equal(sent.length,2);
  stale=false;smtpFailure=true;await request({action:'dispatch'},cron);assert.equal(results.at(-1),503);
  smtpFailure=false;language='en';assert.equal((await request({action:'test'},auth)).status,200);assert(String(sent.at(-1)?.html).includes('lang="en"'));assert(String(sent.at(-1)?.subject).includes('Your test email'));
  await request({action:'dispatch'},cron);assert(String(sent.at(-1)?.html).includes('1 December 2026'));assert(String(sent.at(-1)?.text).includes('RCA'));
  language='ro';digest='due';let count=sent.length;
  const result=await (await request({action:'dispatch'},cron)).json();assert.equal(result.digests.accepted,1);assert.equal(digestResults.at(-1),200);
  const mail=sent.at(-1)!;assert.equal(sent.length,count+2);assert.equal(mail.to,'owner@example.test');
  assert.equal(mail.messageId,'<digest@rivse.com>');
  assert(String(mail.subject).includes('2 scadențe'));assert(String(mail.html).includes('Ion &lt;Pop&gt;'),'client names are escaped');
  assert(String(mail.html).includes('B 123 ABC'));assert(String(mail.html).includes('Schimb anvelope'));assert(String(mail.html).includes('1 scadență depășită'));
  digest='nothing';await request({action:'dispatch'},cron);assert.equal(digestResults.at(-1),409,'no item on a lead day cancels the digest');
  digest='missing';assert.equal((await (await request({action:'dispatch'},cron)).json()).digests.skipped,true,'older databases without Business tables still dispatch');
  digest='due';language='en';await request({action:'dispatch'},cron);assert(String(sent.at(-1)?.subject).includes('2 due dates today'));
 }finally{Object.defineProperty(Deno,'serve',{configurable:true,value:originalServe});globalThis.fetch=originalFetch;nodemailer.createTransport=originalTransport}
});
