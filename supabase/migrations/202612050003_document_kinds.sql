begin;

alter table public.documents drop constraint if exists documents_auto_kind;
alter table public.documents drop constraint if exists documents_kind;
alter table public.documents add constraint documents_kind check (
 document_kind is null
 or (entry_type = 'document' and (
   (category = 'Vehicles' and document_kind in ('RCA','ITP','ROV','CAS','REV','KIT','PARK'))
   or (category = 'Personal' and document_kind in ('CI','PER','PAS','SAN'))
 ))
 or (entry_type = 'other' and (
   (category = 'Vehicles' and document_kind = 'AUTO_OTHER')
   or (category = 'Personal' and document_kind = 'OTHER')
 ))
);

commit;
