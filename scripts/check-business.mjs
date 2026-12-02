import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite(),a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
const rows=async(sql,params=[])=>(await db.query(sql,params)).rows;
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;insert into auth.users values('${a}','a@example.com',now()),('${b}','b@example.com',null);`);
 const base=readFileSync('supabase/migrations/202611300001_business.sql','utf8'),workspace=readFileSync('supabase/migrations/202612020001_business_workspace.sql','utf8');
 await db.exec(base);await db.exec(base);
 async function asUser(id){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role authenticated')}
 async function asService(){await db.exec('reset role');await db.exec('set role service_role')}

 // Legacy rows: same client written twice with different case, a plate shared by two clients.
 await asUser(a);await db.query("insert into business_profiles(user_id,name,activity) values($1,'Service','service')",[a]);
 await db.query(`insert into business_records(user_id,client_name,phone,plate,kind,due_date) values
  ($1,'Ion Pop','0722','b 01 abc','RCA','2026-12-01'),($1,'ion pop ','0722','B 01  ABC','ITP','2027-01-01'),($1,'Ana','','CJ 22 XYZ','REV','2027-02-01'),($1,'Mihai','','B 01 ABC','RCA','2027-03-01')`,[a]);
 await db.exec('reset role');await db.exec(workspace);await db.exec(workspace);

 await asUser(a);
 assert.equal((await rows('select * from business_clients')).length,3,'legacy clients deduplicated by name and phone');
 assert.equal((await rows('select * from business_vehicles')).length,2,'legacy plates normalized and deduplicated');
 const legacy=await rows('select r.kind,c.name,v.plate from business_records r join business_clients c on c.id=r.client_id left join business_vehicles v on v.id=r.vehicle_id order by r.due_date');
 assert.deepEqual(legacy.map(r=>[r.kind,r.plate]),[['RCA','B 01 ABC'],['ITP','B 01 ABC'],['REV','CJ 22 XYZ'],['RCA',null]]);
 assert.equal(legacy[3].name,'Mihai','record keeps its client when the plate belongs to another client');
 assert.equal((await rows("select 1 from information_schema.columns where table_name='business_records' and column_name in('client_name','phone','plate')")).length,0);

 const [client]=await rows("insert into business_clients(user_id,name,phone) values($1,'Radu','0733') returning id",[a]);
 const [vehicle]=await rows("insert into business_vehicles(user_id,client_id,plate) values($1,$2,'IF 10 RAD') returning id",[a,client.id]);
 await assert.rejects(()=>db.query("insert into business_vehicles(user_id,client_id,plate) values($1,$2,'if 10  rad')",[a,client.id]),'duplicate plate per business');
 await assert.rejects(()=>db.query("insert into business_vehicles(user_id,client_id,plate,vin) values($1,$2,'X 1','BAD')",[a,client.id]));
 const [record]=await rows("insert into business_records(user_id,client_id,vehicle_id,kind,due_date,amount) values($1,$2,$3,'CAS',current_date+7,1200) returning *",[a,client.id,vehicle.id]);
 assert.equal((await rows("select action from business_record_events where record_id=$1",[record.id]))[0].action,'created');
 await assert.rejects(()=>db.query("insert into business_records(user_id,client_id,vehicle_id,kind,due_date) values($1,(select id from business_clients where name='Ana'),$2,'RCA',current_date)",[a,vehicle.id]),'vehicle must belong to the record client');
 await assert.rejects(()=>db.query("insert into business_records(user_id,client_id,kind,due_date) values($1,$2,'XYZ',current_date)",[a,client.id]));

 const [contacted]=await rows("select * from business_record_action($1,'contacted','whatsapp','Trimis mesaj')",[record.id]);
 assert.equal(contacted.status,'contacted');
 await assert.rejects(()=>db.query("select business_renew_record($1,current_date,current_date+30)",[record.id]),'stale due date is rejected');
 const [renewed]=await rows("select * from business_renew_record($1,$2,$3::date,1300)",[record.id,record.due_date,'2030-01-01']);
 assert.equal(renewed.status,'open');assert.equal(Number(renewed.amount),1300);
 assert.deepEqual((await rows('select action,channel from business_record_events where record_id=$1 order by created_at,action',[record.id])).map(e=>e.action).sort(),['contacted','created','renewed']);

 // Moving a vehicle to another client moves its records too.
 const [other]=await rows("insert into business_clients(user_id,name) values($1,'Firma SRL') returning id",[a]);
 await db.query('update business_vehicles set client_id=$1 where id=$2',[other.id,vehicle.id]);
 assert.equal((await rows('select client_id from business_records where id=$1',[record.id]))[0].client_id,other.id);
 await db.query('delete from business_vehicles where id=$1',[vehicle.id]);
 assert.equal((await rows('select vehicle_id from business_records where id=$1',[record.id]))[0].vehicle_id,null,'deleting a vehicle keeps its records');

 await asUser(b);
 for(const table of ['business_profiles','business_records','business_clients','business_vehicles','business_record_events','business_digest_deliveries'])assert.equal((await rows(`select * from ${table}`)).length,0,'isolated: '+table);
 await assert.rejects(()=>db.query("select business_record_action($1,'lost')",[record.id]));
 await db.query("insert into business_profiles(user_id,name,activity) values($1,'Broker','broker')",[b]);
 await assert.rejects(()=>db.query("insert into business_clients(user_id,name) values($1,'X')",[a]));
 await assert.rejects(()=>db.query("insert into business_records(user_id,client_id,kind,due_date) values($1,$2,'RCA',current_date)",[b,client.id]),'cannot reference another account client');
 await assert.rejects(()=>db.query("update business_profiles set digest_timezone='Mars/Base' where user_id=$1",[b]));
 await assert.rejects(()=>db.query("select * from claim_business_digests(5)"));

 // Digest: one per local day, only when a record hits a lead day, only for confirmed accounts.
 await asUser(a);await db.query("update business_profiles set digest_enabled=true,digest_hour=0,lead_days='{7,7,30}' where user_id=$1",[a]);
 assert.deepEqual((await rows('select lead_days from business_profiles where user_id=$1',[a]))[0].lead_days,[30,7]);
 const [anaClient]=await rows("select id from business_clients where name='Ana'");
 await db.query("insert into business_records(user_id,client_id,kind,due_date) values($1,$2,'ITP',(now() at time zone 'Europe/Bucharest')::date+7)",[a,anaClient.id]);
 await asUser(b);await db.query("update business_profiles set digest_enabled=true,digest_hour=0 where user_id=$1",[b]);
 await asService();
 const claimed=await rows('select * from claim_business_digests(5)');
 assert.equal(claimed.length,1);assert.equal(claimed[0].user_id,a,'unconfirmed account gets no digest');
 assert.equal((await rows('select * from claim_business_digests(5)')).length,0,'claimed delivery is leased');
 await db.query('select finish_business_digest($1,$2,200)',[claimed[0].id,claimed[0].lease_token]);
 assert.equal((await rows('select * from claim_business_digests(5)')).length,0,'one digest per day');
 assert.equal((await rows('select status from business_digest_deliveries'))[0].status,'accepted');

 await asUser(a);await db.query('delete from business_profiles where user_id=$1',[a]);
 for(const table of ['business_records','business_clients','business_vehicles','business_record_events','business_digest_deliveries'])assert.equal((await rows(`select * from ${table}`)).length,0,'cascade: '+table);
 console.log('PASS: Business migrations, legacy backfill, client/vehicle ownership, status and renewal history, owner isolation, digest queue and cascade.');
}finally{await db.close()}
