import {createClient} from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@10.6.1';
import {timingSafeEqual} from 'node:crypto';
import {businessDigestMail,reminderMail,subscriptionMail,testMail} from './logic.ts';
import type {DigestItem,EmailMessage} from './logic.ts';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info, x-cron-secret','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{...cors,'Content-Type':'application/json'}});
const url=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const username='hello.rivse@gmail.com',password=Deno.env.get('GMAIL_APP_PASSWORD')?.replace(/\s/g,''),secret=Deno.env.get('EMAIL_CRON_SECRET');
const ready=!!(password&&secret);
const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const smtp=nodemailer.createTransport({host:'smtp.gmail.com',port:465,secure:true,auth:{user:username,pass:password},connectionTimeout:8000,greetingTimeout:8000,socketTimeout:10000});
const sameSecret=(given:string,expected:string)=>{const a=new TextEncoder().encode(given),b=new TextEncoder().encode(expected);return a.length===b.length&&timingSafeEqual(a,b)};
async function send(to:string,mail:EmailMessage,id?:string){
 const result=await smtp.sendMail({from:{name:'Rivse',address:username},to, ...mail,...(id?{messageId:`<${id}@rivse.com>`}:{})});
 if(!result.accepted?.length)throw Error('Recipient not accepted');
}
const dayNumber=(value:string)=>Date.parse(value+'T00:00:00Z')/86400000;
// Daily Business digests. Missing Business tables (older databases) are skipped, not treated as failures.
async function dispatchBusinessDigests(){
 const {data:jobs,error}=await admin.rpc('claim_business_digests',{batch_size:5});
 if(error)return {claimed:0,accepted:0,failed:0,skipped:true};
 let accepted=0,failed=0;
 for(const job of jobs||[]){
  let code=503;
  try{
   const [{data:profile,error:pe},{data:{user},error:ue},{data:records,error:re}]=await Promise.all([
    admin.from('business_profiles').select('name,digest_enabled,lead_days').eq('user_id',job.user_id).maybeSingle(),
    admin.auth.admin.getUserById(job.user_id),
    admin.from('business_records').select('client_id,vehicle_id,kind,label,due_date,status').eq('user_id',job.user_id).neq('status','lost').order('due_date').limit(2000)
   ]);
   if(pe||ue||re)throw Error('Read failed');
   const leads=new Set<number>(profile?.lead_days||[]),today=dayNumber(job.local_date);
   const due=(records||[]).map(r=>({...r,days:dayNumber(r.due_date)-today})).filter(r=>leads.has(r.days));
   const overdue=(records||[]).filter(r=>dayNumber(r.due_date)<today&&(r.status==='open'||r.status==='contacted')).length;
   if(!profile?.digest_enabled||!user?.email_confirmed_at||!user.email||!due.length)code=409;
   else{
    const clientIds=[...new Set(due.map(r=>r.client_id))],vehicleIds=[...new Set(due.map(r=>r.vehicle_id).filter(Boolean))];
    const [{data:clients,error:ce},{data:vehicles,error:ve}]=await Promise.all([
     admin.from('business_clients').select('id,name').eq('user_id',job.user_id).in('id',clientIds),
     vehicleIds.length?admin.from('business_vehicles').select('id,plate').eq('user_id',job.user_id).in('id',vehicleIds):Promise.resolve({data:[],error:null})
    ]);
    if(ce||ve)throw Error('Read failed');
    const names=new Map((clients||[]).map(c=>[c.id,c.name])),plates=new Map((vehicles||[]).map(v=>[v.id,v.plate]));
    const items:DigestItem[]=due.sort((a,b)=>a.days-b.days).map(r=>({kind:r.kind,label:r.label,client:names.get(r.client_id)||'—',plate:r.vehicle_id?plates.get(r.vehicle_id):null,due_date:r.due_date,days:r.days,status:r.status}));
    await send(user.email,businessDigestMail({name:profile.name,items,overdue},user.user_metadata?.duevo_language==='en'?'en':'ro'),job.id);code=200;accepted++;
   }
  }catch{failed++}
  const {error:finish}=await admin.rpc('finish_business_digest',{delivery_id:job.id,claim_token:job.lease_token,result_code:code});if(finish)throw finish;
 }
 return {claimed:jobs?.length||0,accepted,failed};
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 try{
 const raw=await req.text();if(raw.length>4096)return json({error:'Request too large'},413);
 let body;try{body=JSON.parse(raw)}catch{return json({error:'Invalid JSON'},400)}
 if(!body||typeof body.action!=='string')return json({error:'Missing action'},400);
 if(body.action==='dispatch'){
  if(!secret||!sameSecret(req.headers.get('x-cron-secret')||'',secret))return json({error:'Unauthorized'},401);
  if(!ready)return json({error:'Email secrets missing'},503);
  const {data:jobs,error}=await admin.rpc('claim_email_deliveries',{batch_size:5});if(error)throw error;
  let accepted=0,failed=0;
  for(const job of jobs||[]){
   let code=503;
   try{
    const [{data:doc,error:de},{data:pref,error:pe},{data:{user},error:ue},{data:lease,error:le}]=await Promise.all([
     admin.from('documents').select('id,name,expires,event_time,reminder_version,completed_at,subscription_id').eq('id',job.document_id).eq('user_id',job.user_id).maybeSingle(),
     admin.from('email_preferences').select('enabled').eq('user_id',job.user_id).maybeSingle(),
     admin.auth.admin.getUserById(job.user_id),
     admin.from('email_deliveries').select('status,lease_token').eq('id',job.id).maybeSingle()
    ]);
    if(de||pe||ue||le)throw Error('Read failed');
    if(!doc||doc.completed_at||doc.reminder_version!==job.document_version||!pref?.enabled||!user?.email_confirmed_at||!user.email||lease?.status!=='sending'||lease.lease_token!==job.lease_token)code=409;
    else{
     const language=user.user_metadata?.duevo_language==='en'?'en':'ro';
     let mail:EmailMessage|null=null;
     if(doc.subscription_id){
      const {data:item,error}=await admin.from('subscriptions')
       .select('id,name,amount,currency,next_date,trial_ends_on,cancel_by,cancelled_at')
       .eq('id',doc.subscription_id).eq('user_id',job.user_id).maybeSingle();
      if(error)throw error;
      if(item&&!item.cancelled_at&&(item.cancel_by||item.trial_ends_on||item.next_date)===doc.expires)mail=subscriptionMail(item,language);
     }else mail=reminderMail(doc,job.lead,language);
     if(mail){await send(user.email,mail,job.id);code=200;accepted++}
     else code=409;
    }
   }catch{failed++}
   const {error:finish}=await admin.rpc('finish_email_delivery',{delivery_id:job.id,claim_token:job.lease_token,result_code:code});if(finish)throw finish;
  }
  const digests=await dispatchBusinessDigests();
  return json({claimed:jobs?.length||0,accepted,failed,digests});
 }
 const authorization=req.headers.get('authorization')||'';
 if(!authorization.startsWith('Bearer '))return json({error:'Unauthorized'},401);
 const {data:{user},error:authError}=await admin.auth.getUser(authorization.slice(7));
 if(authError||!user)return json({error:'Unauthorized'},401);
 if(body.action==='config'){
  const [{data:preferences,error:pe},{data:health,error:he},{data:testStatus,error:te}]=await Promise.all([
   admin.from('email_preferences').select('enabled,hour,timezone').eq('user_id',user.id).maybeSingle(),
   admin.rpc('email_health'),
   admin.rpc('email_test_status',{account_id:user.id})
  ]);
  return json({configured:ready&&!pe&&!he,email:user.email||null,verified:!!user.email_confirmed_at,preferences,lastRun:health?.lastRun||null,testRetryAt:te?null:testStatus?.retryAt??null});
 }
 if(body.action==='test'){
  if(!ready)return json({error:'Serviciul de email nu este configurat.'},503);
  if(!user.email_confirmed_at||!user.email)return json({error:'Confirmă adresa de email înainte de activare.'},403);
  const {data,error}=await admin.rpc('email_test_status',{account_id:user.id,reserve:true});
  if(error||!data)throw Error('Could not reserve email test');
  const {allowed,retryAt}=data;
  if(!allowed)return retryAt
   ?json({error:'Poți trimite maximum 2 emailuri de test în 24 de ore, la cel puțin 15 minute distanță.',retryAt},429)
   :json({error:'Activează alertele prin email pentru a trimite un test.'},403);
  try{
   await send(user.email,testMail(user.user_metadata?.duevo_language==='en'?'en':'ro'));
   return json({accepted:true,retryAt});
  }catch{return json({error:'Gmail nu a acceptat trimiterea. Încearcă din nou când testul este disponibil.',retryAt},502)}
 }
 return json({error:'Unknown action'},400);
 }catch{return json({error:'Serviciul de email nu este disponibil momentan.'},503)}
});
