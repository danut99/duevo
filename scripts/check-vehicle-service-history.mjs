import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite(),a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',profile='33333333-3333-4333-8333-333333333333',car='44444444-4444-4444-8444-444444444444';
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;create table public.vehicles(id uuid primary key,profile_id uuid not null,user_id uuid not null,unique(id,profile_id,user_id));insert into auth.users values('${a}'),('${b}');insert into public.vehicles values('${car}','${profile}','${a}');`);
 const sql=readFileSync('supabase/migrations/202611290005_vehicle_service_history.sql','utf8');await db.exec(sql);await db.exec(sql);
 async function asUser(id){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role authenticated')}
 await asUser(a);await db.query("insert into public.vehicle_service_history(user_id,profile_id,vehicle_id,description,service_date,mileage_km) values($1,$2,$3,'Schimb ulei','2026-11-01',12000)",[a,profile,car]);
 await db.exec('reset role');const costSql=readFileSync('supabase/migrations/202611290006_vehicle_service_cost.sql','utf8');await db.exec(costSql);await db.exec(costSql);
 await asUser(a);const oldEntry=(await db.query('select cost_amount,cost_currency from public.vehicle_service_history')).rows[0];assert.equal(oldEntry.cost_amount,null);assert.equal(oldEntry.cost_currency,null);
 await db.query("insert into public.vehicle_service_history(user_id,profile_id,vehicle_id,description,service_date,cost_amount,cost_currency) values($1,$2,$3,'Revizie',current_date,123.45,'RON'),($1,$2,$3,'Piese',current_date,20,'EUR')",[a,profile,car]);
 await assert.rejects(()=>db.query("insert into public.vehicle_service_history(user_id,profile_id,vehicle_id,description,service_date,cost_amount,cost_currency) values($1,$2,$3,'Invalid',current_date,-1,'RON')",[a,profile,car]));
 await assert.rejects(()=>db.query("insert into public.vehicle_service_history(user_id,profile_id,vehicle_id,description,service_date,cost_amount,cost_currency) values($1,$2,$3,'Invalid',current_date,10,null)",[a,profile,car]));
 await assert.rejects(()=>db.query("insert into public.vehicle_service_history(user_id,profile_id,vehicle_id,description,service_date,cost_amount,cost_currency) values($1,$2,$3,'Invalid',current_date,null,'RON')",[a,profile,car]));
 await assert.rejects(()=>db.query("insert into public.vehicle_service_history(user_id,profile_id,vehicle_id,description,service_date,mileage_km) values($1,$2,$3,'Invalid',current_date,-1)",[a,profile,car]));
 await asUser(b);assert.equal((await db.query('select * from public.vehicle_service_history')).rows.length,0);assert.equal((await db.query("update public.vehicle_service_history set description='Other' returning id")).rows.length,0);await assert.rejects(()=>db.query("insert into public.vehicle_service_history(user_id,profile_id,vehicle_id,description,service_date) values($1,$2,$3,'Wrong owner',current_date)",[b,profile,car]));
 await db.exec('reset role');await db.query('delete from public.vehicles where id=$1',[car]);assert.equal((await db.query('select * from public.vehicle_service_history')).rows.length,0);console.log('PASS: repeatable migration, owner isolation, validation and vehicle deletion cascade.');
}finally{await db.close()}
