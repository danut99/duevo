import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const db = new PGlite();
const owner = '11111111-1111-4111-8111-111111111111';
const readSql = path => readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
const migrate = name => db.exec(readSql(`supabase/migrations/${name}.sql`));

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
    grant usage on schema auth to authenticated, anon, service_role;
    create schema storage;
    create table storage.buckets(id text primary key, public boolean);
    create table storage.objects(bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated, anon;
    grant select, insert on storage.objects to authenticated, anon;
    insert into auth.users values ('${owner}');
  `);
  await db.exec(readSql('supabase/schema.sql'));
  assert.equal((await db.query('select * from storage.buckets')).rows.length, 0);

  await migrate('202611210003_wallet_profiles');
  await migrate('202611210004_vehicles');
  await db.exec(`
    insert into storage.buckets values ('documents', false), ('other', false);
    insert into storage.objects values ('documents', '${owner}/old-file');
    create policy "Own document files insert" on storage.objects for insert to authenticated
      with check (bucket_id = 'documents');
    create policy "Other storage access" on storage.objects to authenticated, anon
      using (true) with check (true);
    insert into public.documents(user_id, name, category, expires, file_name, file_key)
      values ('${owner}', 'RCA', 'Vehicles', current_date+30, 'RCA.pdf', '${owner}/old-file');
  `);
  await migrate('202611210009_document_vault');
  await migrate('202611210010_renewal_packets');
  await migrate('202611210012_contextual_file_links');
  await migrate('202612050001_retire_document_uploads');
  await migrate('202612050001_retire_document_uploads');

  assert.equal((await db.query("select public from storage.buckets where id = 'documents'")).rows[0].public, false);
  assert.equal((await db.query('select * from public.document_files')).rows.length, 1);
  assert.equal((await db.query("select * from storage.objects where bucket_id = 'documents'")).rows.length, 1);
  assert.equal((await db.query("select has_column_privilege('authenticated', 'public.document_files', 'document_id', 'UPDATE') as can_update")).rows[0].can_update, false);

  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`set role ${role}`);
    assert.equal((await db.query("select * from storage.objects where bucket_id = 'documents'")).rows.length, 0);
    await assert.rejects(() => db.query("insert into storage.objects values ('documents', 'new-file')"), {code: '42501'});
    await assert.rejects(() => db.query('select * from public.document_files'), {code: '42501'});
    await assert.rejects(() => db.query('select * from public.vault_documents'), {code: '42501'});
    await assert.rejects(() => db.query('select * from public.renewal_packets'), {code: '42501'});
    await db.exec('reset role');
  }
  await db.exec('set role authenticated');
  await db.query("insert into storage.objects values ('other', 'new-file')");
  const document = (await db.query("insert into public.documents (user_id,name,category,expires) values ($1,'ITP','Vehicles',current_date+90) returning id", [owner])).rows[0];
  assert.equal((await db.query('delete from public.documents where id = $1 returning id', [document.id])).rows.length, 1);
  console.log('PASS: retired storage is inaccessible to clients, with existing data preserved and document CRUD available.');
} finally {
  await db.close();
}
