-- Older app versions do not know the DPS section; ignore their deletes of DPS records
create or replace function public.doc_save(p_token text, p_docs jsonb, p_dels jsonb) returns bigint language plpgsql security definer set search_path = 'public' as $$ 
declare me public.app_users; r jsonb; m bigint; 
begin me := _sess(p_token); 
for r in select * from jsonb_array_elements(coalesce(p_docs,'[]'::jsonb)) loop 
if not _coll_ok(r->>'c') then raise exception 'bad_collection %', r->>'c'; end if; 
if coalesce(r->>'i','') = '' or length(r->>'i') > 200 then raise exception 'bad_id'; end if; 
if pg_column_size(r->'d') > 2000000 then raise exception 'too_large'; end if; 
if (r->>'c') = 'meta' and not _can(me,'settings',2) then continue; end if; 
insert into app_docs(collection,id,data,deleted,seq,updated_at,updated_by) values (r->>'c', r->>'i', coalesce(r->'d','{}'::jsonb), false, nextval('app_seq'), now(), me.id) 
on conflict (collection,id) do update set data = excluded.data, deleted = false, seq = excluded.seq, updated_at = now(), updated_by = me.id 
where app_docs.data is distinct from excluded.data or app_docs.deleted; end loop; 
for r in select * from jsonb_array_elements(coalesce(p_dels,'[]'::jsonb)) loop 
if not _coll_ok(r->>'c') then raise exception 'bad_collection %', r->>'c'; end if; 
if (r->>'c') in ('log','history') then continue; end if; 
if (r->>'c') = 'dps' and coalesce(r->>'v','') <> '2' then continue; end if; -- older app versions do not know DPS: ignore their deletes 
if not _can_delete(me, r->>'c') then raise exception 'no_permission_delete'; end if; 
update app_docs set data = '{}'::jsonb, deleted = true, seq = nextval('app_seq'), updated_at = now(), updated_by = me.id 
where collection = r->>'c' and id = r->>'i' and not deleted; end loop; 
select coalesce(max(seq),0) into m from app_docs; return m; end $$; 
