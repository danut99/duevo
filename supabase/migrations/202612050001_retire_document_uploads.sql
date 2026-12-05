begin;

update storage.buckets set public = false where id = 'documents' and public;

drop policy if exists "Own document files select" on storage.objects;
drop policy if exists "Own document files insert" on storage.objects;
drop policy if exists "Own document files delete" on storage.objects;
drop policy if exists "Retired documents bucket" on storage.objects;
create policy "Retired documents bucket" on storage.objects
 as restrictive for all to anon, authenticated
 using (bucket_id <> 'documents')
 with check (bucket_id <> 'documents');

drop policy if exists own_document_files on public.document_files;
drop policy if exists own_vault_documents on public.vault_documents;
drop policy if exists own_renewal_packets on public.renewal_packets;
revoke all on public.document_files, public.vault_documents, public.renewal_packets from public, anon, authenticated;
revoke update (document_id, vault_document_id) on public.document_files from public, anon, authenticated;

commit;
