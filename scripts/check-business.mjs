import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite(),a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;insert into auth.users values('${a}'),('${b}');`);
 const sql=readFileSync('supabase/migrations/202611300001_business.sql','utf8');await db.exec(sql);await db.exec(sql);
 async function asUser(id){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role authenticated')}
 await asUser(a);await db.query("insert into business_profiles(user_id,name,activity) values($1,'Service','service')",[a]);
 await db.query("insert into business_records(user_id,client_name,plate,kind,due_date) values($1,'Client','B 01 ABC','REV','2026-12-01')",[a]);
 await assert.rejects(()=>db.query("insert into business_records(user_id,client_name,plate,kind,due_date) values($1,'Client','B 01 ABC','OTHER','2026-12-01')",[a]));
 await asUser(b);assert.equal((await db.query('select * from business_profiles')).rows.length,0);assert.equal((await db.query('select * from business_records')).rows.length,0);
 assert.equal((await db.query("update business_records set client_name='Changed' returning id")).rows.length,0);
 await assert.rejects(()=>db.query("insert into business_records(user_id,client_name,plate,kind,due_date) values($1,'Client','B 01 ABC','RCA','2026-12-01')",[a]));
 await asUser(a);await db.query('delete from business_profiles where user_id=$1',[a]);assert.equal((await db.query('select * from business_records')).rows.length,0);
 console.log('PASS: Business migration, owner isolation, validation and cascade.');
}finally{await db.close()}
