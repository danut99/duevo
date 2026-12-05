import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {sourceModule} from './source-module.mjs';

const file=path=>readFileSync(path,'utf8').replace(/^\uFEFF/,'');
const migration=path=>file('supabase/migrations/'+path+'.sql');
const user='11111111-1111-4111-8111-111111111111';
const other='22222222-2222-4222-8222-222222222222';
const db=new PGlite();
const rows=async(sql,params)=> (await db.query(sql,params)).rows;
async function asUser(id){
 await db.exec('reset role');
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
 await db.exec('set role authenticated');
}

try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
  create schema auth;
  create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$
   select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
  $$;
  grant usage on schema auth to authenticated,anon,service_role;
  create schema storage;
  create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
  insert into auth.users values('${user}','a@example.test',now()),('${other}','b@example.test',now());`);
 await db.exec(file('supabase/schema.sql'));
 for(const name of [
  '202611210001_reminders_and_renewals','202611210003_wallet_profiles','202611210005_personal_terms',
  '202611210007_multiple_notification_hours','202611210008_term_lifecycle_and_timed_reminders',
  '202611220001_email_reminders','202611270001_custom_reminder_days',
  '202611290001_subscriptions','202611290002_subscription_permissions','202611290004_subscription_cancellation',
 ])await db.exec(migration(name));
 await asUser(user);
 const [{profile}]=await rows('select public.ensure_wallet_profile() as profile');
 const [{id:old}]=await rows("insert into public.subscriptions(user_id,profile_id,name,amount,currency,interval_months,next_date) values ($1,$2,'Existing',5,'EUR',1,current_date+1) returning id",[user,profile]);
 await db.exec('reset role');
 await db.exec(migration('202612040001_subscription_reminders'));
 await db.exec(migration('202612040001_subscription_reminders'));
 await db.exec(migration('202612040002_subscription_currencies'));
 await db.exec(migration('202612040002_subscription_currencies'));
 await db.exec(migration('202612050002_reminder_worker_document_access'));
 await asUser(user);
 await db.query("update public.subscriptions set currency='GBP' where id=$1",[old]);
 await assert.rejects(()=>db.query("update public.subscriptions set currency='ZZZ' where id=$1",[old]));
 await db.exec('reset role');
 assert.equal((await rows('select * from public.documents')).length,0,'existing subscriptions are not enrolled automatically');

 await asUser(user);
 await db.query("select public.save_email_preferences(true,0,'UTC')");
 await db.query("insert into public.push_subscriptions(user_id,endpoint,p256dh,auth,timezone,hour) values($1,'https://fcm.googleapis.com/fcm/send/sub-test',$2,$3,'UTC',0)",[user,'A'.repeat(87),'B'.repeat(22)]);
 const [{id}]=await rows(`insert into public.subscriptions
  (user_id,profile_id,name,amount,currency,interval_months,next_date,trial_ends_on,cancel_by,billing_channel,reminder_days)
  values($1,$2,'Trial',12.99,'EUR',1,current_date+6,current_date+5,current_date+3,'apple',array[3,1])
  returning id`,[user,profile]);
 assert.equal((await rows('select * from public.documents')).length,0,'internal subscription schedule is private');
 await assert.rejects(()=>db.query("insert into public.documents(user_id,profile_id,name,expires,reminder_days,subscription_id) values($1,$2,'Spoof',current_date,array[1],$3)",[user,profile,id]));
 await assert.rejects(()=>db.query('update public.subscriptions set cancel_by=trial_ends_on+1 where id=$1',[id]));
 await asUser(other);
 assert.equal((await rows('select id from public.subscriptions where id=$1',[id])).length,0);
 assert.equal((await rows('update public.subscriptions set cancelled_at=now() where id=$1 returning id',[id])).length,0);
 await db.exec('reset role');
 const [schedule]=await rows('select id,reminder_days,expires=current_date+3 as cancellation_deadline from public.documents where subscription_id=$1',[id]);
 assert(schedule.cancellation_deadline);
 assert.deepEqual(schedule.reminder_days,[3,1]);
 await db.exec('set role service_role');
 const [emailJob]=await rows('select * from public.claim_email_deliveries(5)');
 const [pushJob]=await rows('select * from public.claim_push_deliveries(10)');
 assert.equal(emailJob.document_id,schedule.id);
 assert.equal(pushJob.document_id,schedule.id);
 const [emailSchedule]=await rows('select id,name,expires,event_time,reminder_version,completed_at,subscription_id from public.documents where id=$1 and user_id=$2',[emailJob.document_id,user]);
 const [pushSchedule]=await rows('select reminder_version,profile_id,completed_at,name,entry_type,user_id,expires,subscription_id from public.documents where id=$1',[pushJob.document_id]);
 assert.equal(emailSchedule.subscription_id,id);
 assert.equal(pushSchedule.subscription_id,id);
 assert.equal((await rows('select id,name,trial_ends_on,cancel_by,next_date,cancelled_at,amount,currency from public.subscriptions where id=$1 and user_id=$2',[id,user])).length,1);
 await assert.rejects(()=>rows('select notes from public.documents where id=$1',[schedule.id]),{code:'42501'});
 assert.equal((await rows('select * from public.claim_email_deliveries(5)')).length,0);
 assert.equal((await rows('select * from public.claim_push_deliveries(10)')).length,0);

 await asUser(user);
 await db.query('update public.subscriptions set cancel_by=current_date+4 where id=$1',[id]);
 await db.exec('reset role');
 assert.equal((await rows('select * from public.email_deliveries')).length,0,'rescheduling clears claimed alerts');
 assert.equal((await rows('select * from public.push_deliveries')).length,0);
 assert.equal((await rows('select * from public.claim_email_deliveries(5)')).length,0);

 await asUser(user);
 await db.query('update public.subscriptions set cancelled_at=now() where id=$1',[id]);
 await db.exec('reset role');
 assert.equal((await rows('select * from public.documents where subscription_id=$1',[id])).length,0);
 await asUser(user);
 await db.query('update public.subscriptions set reminder_days=array[1] where id=$1',[old]);
 await db.exec('reset role');
 assert.equal((await rows('select * from public.claim_email_deliveries(5)')).length,1,'recurring subscriptions also enter the queue');
 assert.equal((await rows('select * from public.claim_push_deliveries(10)')).length,1);
 await asUser(user);
 await db.query('delete from public.subscriptions where id=$1',[old]);
 await db.exec('reset role');
 assert.equal((await rows('select * from public.documents')).length,0);
 assert.equal((await rows('select * from public.email_deliveries')).length,0);
 assert.equal((await rows('select * from public.push_deliveries')).length,0);

 const {subscriptionMail}=await import(sourceModule(file('supabase/functions/email/logic.ts')));
 const {subscriptionNotification}=await import(sourceModule(file('supabase/functions/push/logic.ts')));
 const item={id,name:'Trial <test>',amount:12.99,currency:'EUR',next_date:'2027-01-08',trial_ends_on:'2027-01-08',cancel_by:'2027-01-07'};
 const path='/documents?category=Subscriptions&subscription='+id;
 const en=subscriptionMail(item,'en'),ro=subscriptionMail(item,'ro');
 assert(en.text.includes('Cancel by: 7 Jan 2027'));
 assert(en.text.includes('First charge: €12.99'));
 assert(ro.text.includes('Anulează până la: 07.01.2027'));
 assert(en.html.includes('Trial &lt;test&gt;'));
 assert(en.text.includes(path));
 assert.equal(subscriptionNotification(id,1,3,'Trial',true,'en').url,path);
 assert(subscriptionNotification(id,1,1,'Trial',false,'ro').body.includes('mâine'));
 console.log('PASS: subscription reminder migration, private schedules, email and push queues, retries without duplicates, rescheduling, cancellation, deletion, and bilingual notification text.');
}finally{await db.close();}
