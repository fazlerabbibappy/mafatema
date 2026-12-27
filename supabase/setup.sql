-- M/S MA-FATEMA ENTERPRISE: one-time server setup. Paste into Supabase > SQL Editor of a NEW, empty project and press Run once.
-- MA-FATEMA server schema (Supabase project "ma-fatema"), A.HAKIM style:
-- software users + sessions + one row per record + backups, all reached only through checked RPC functions.
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron;

create table public.app_users (
  id text primary key, name text not null,
  role text not null default 'user' check (role in ('admin','user')),
  on_ boolean not null default true, perm jsonb, pw_hash text not null,
  must_change boolean not null default false, fails integer not null default 0, locked_until timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.app_sessions (
  token_hash text primary key, user_id text not null references public.app_users(id) on delete cascade,
  created_at timestamptz not null default now(), expires_at timestamptz not null);
create sequence public.app_seq;
create table public.app_docs (
  collection text not null, id text not null, data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false, seq bigint not null default nextval('public.app_seq'),
  updated_at timestamptz not null default now(), updated_by text, primary key (collection, id));
create index app_docs_seq_idx on public.app_docs(seq);
create table public.backup_runs (id bigint generated always as identity primary key, run_at timestamptz not null default now(), run_by text, docs_copied integer, note text);
create table public.backup_docs (run_id bigint not null references public.backup_runs(id) on delete cascade, collection text not null, doc_id text not null, data jsonb not null, primary key (run_id, collection, doc_id));

alter table public.app_users enable row level security;
alter table public.app_sessions enable row level security;
alter table public.app_docs enable row level security;
alter table public.backup_runs enable row level security;
alter table public.backup_docs enable row level security;
revoke all on public.app_users, public.app_sessions, public.app_docs, public.backup_runs, public.backup_docs from anon, authenticated;
revoke all on sequence public.app_seq from anon, authenticated;

-- ===== functions (exported from the live database) =====
create or replace function public._coll_ok(c text) returns boolean language sql immutable set search_path = '' as $$
  select c in ('meta','salary','categories','brands','sizes','units','products','parties','accounts','outlets','heads','expenses','vouchers','payments','adjustments','transfers','staff','loans','loanPays','sideBiz','sideItems','sideTxns','commAdj','log','history','trash') $$;
create or replace function public._juser(u public.app_users) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id',u.id,'username',u.id,'name',u.name,'role',u.role,'active',u.on_,'perms',coalesce(u.perm,'{}'::jsonb),'mustChange',u.must_change) $$;
create or replace function public._mktoken(p_uid text) returns text language plpgsql security definer set search_path = 'public','extensions' as $$
declare t text := encode(gen_random_bytes(32),'hex');
begin delete from app_sessions where expires_at < now();
  insert into app_sessions(token_hash,user_id,expires_at) values (encode(digest(t,'sha256'),'hex'), p_uid, now() + interval '30 days'); return t; end $$;
create or replace function public._sess(p_token text) returns public.app_users language plpgsql security definer set search_path = 'public','extensions' as $$
declare u public.app_users;
begin select au.* into u from app_sessions s join app_users au on au.id = s.user_id
   where s.token_hash = encode(digest(coalesce(p_token,''),'sha256'),'hex') and s.expires_at > now() and au.on_;
  if not found then raise exception 'not_signed_in' using errcode = '28000'; end if; return u; end $$;
create or replace function public._can(u public.app_users, p_mod text, p_lvl int) returns boolean language sql stable set search_path = '' as $$
  select u.role = 'admin' or coalesce((u.perm->>p_mod)::int,0) >= p_lvl $$;
create or replace function public._mod_of(c text) returns text language sql immutable set search_path = '' as $$
  select case c when 'vouchers' then 'sales' when 'payments' then 'payments' when 'expenses' then 'expenses' when 'products' then 'products'
    when 'adjustments' then 'inventory' when 'parties' then 'parties' when 'loans' then 'loans' when 'loanPays' then 'loans'
    when 'transfers' then 'accounts' when 'accounts' then 'accounts' when 'staff' then 'salary' when 'salary' then 'salary'
    when 'sideBiz' then 'side' when 'sideItems' then 'side' when 'sideTxns' then 'side' when 'commAdj' then 'purchases' else 'settings' end $$;
create or replace function public._can_delete(u public.app_users, c text) returns boolean language sql stable set search_path = '' as $$
  select case when c = 'trash' then true
              when c = 'vouchers' then public._can(u,'sales',3) or public._can(u,'purchases',3) or public._can(u,'returns',3)
              else public._can(u, public._mod_of(c), 3) end $$;
create or replace function public._backup(p_by text, p_note text) returns bigint language plpgsql security definer set search_path = 'public' as $$
declare rid bigint; n int;
begin insert into backup_runs(run_by,note) values (p_by,p_note) returning id into rid;
  insert into backup_docs(run_id,collection,doc_id,data) select rid, collection, id, data from app_docs where not deleted;
  get diagnostics n = row_count; update backup_runs set docs_copied = n where id = rid;
  delete from backup_runs where id in (select id from backup_runs order by run_at desc offset 60); return rid; end $$;
revoke execute on function public._coll_ok(text), public._juser(public.app_users), public._mktoken(text), public._sess(text),
  public._can(public.app_users,text,int), public._mod_of(text), public._can_delete(public.app_users,text), public._backup(text,text) from public, anon, authenticated;

create or replace function public.app_ping() returns jsonb language sql security definer set search_path = 'public' as $$ select jsonb_build_object('ok',true) $$;
create or replace function public.app_login(p_uid text, p_pw text) returns jsonb language plpgsql security definer set search_path = 'public','extensions' as $$
declare u public.app_users;
begin select * into u from app_users where id = lower(btrim(coalesce(p_uid,'')));
  if not found then return jsonb_build_object('ok',false,'error','wrong_password'); end if;
  if not u.on_ then return jsonb_build_object('ok',false,'error','off'); end if;
  if u.locked_until is not null and u.locked_until > now() then return jsonb_build_object('ok',false,'error','locked'); end if;
  if u.pw_hash <> crypt(coalesce(p_pw,''), u.pw_hash) then
    update app_users set fails = fails + 1, locked_until = case when fails + 1 >= 8 then now() + interval '5 minutes' else null end where id = u.id;
    insert into app_docs(collection,id,data,updated_by) values ('log', 'srv'||substr(md5(random()::text||clock_timestamp()::text),1,16),
      jsonb_build_object('id','srv'||substr(md5(random()::text),1,8),'t',to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'u',u.id,'type','login','a','Failed login (wrong password)'||case when u.fails+1>=8 then ' — account locked 5 min' else '' end), u.id);
    return jsonb_build_object('ok',false,'error',case when u.fails + 1 >= 8 then 'locked' else 'wrong_password' end); end if;
  update app_users set fails = 0, locked_until = null where id = u.id;
  return jsonb_build_object('ok',true,'token',_mktoken(u.id),'user',_juser(u)); end $$;
create or replace function public.app_logout(p_token text) returns void language sql security definer set search_path = 'public','extensions' as $$
  delete from app_sessions where token_hash = encode(digest(coalesce(p_token,''),'sha256'),'hex') $$;
create or replace function public.app_me(p_token text) returns jsonb language plpgsql security definer set search_path = 'public','extensions' as $$
begin return _juser(_sess(p_token)); end $$;
create or replace function public.app_users_list(p_token text) returns jsonb language plpgsql security definer set search_path = 'public','extensions' as $$
declare me public.app_users; begin me := _sess(p_token);
  return coalesce((select jsonb_agg(_juser(u) order by u.created_at, u.id) from app_users u), '[]'::jsonb); end $$;
create or replace function public.app_user_save(p_token text, p jsonb) returns jsonb language plpgsql security definer set search_path = 'public','extensions' as $$
declare me public.app_users; t public.app_users; uid text; nm text; pw text; rl text; isnew boolean;
begin me := _sess(p_token);
  if not _can(me,'users',2) then raise exception 'no_permission'; end if;
  uid := lower(btrim(coalesce(p->>'username',''))); nm := btrim(coalesce(p->>'name','')); pw := coalesce(p->>'password','');
  rl := case when p->>'role' = 'admin' then 'admin' else 'user' end;
  if uid = '' or nm = '' then raise exception 'name_required'; end if;
  if uid !~ '^[a-z0-9._-]{2,40}$' then raise exception 'bad_username'; end if;
  select * into t from app_users where id = coalesce(nullif(p->>'id',''), uid); isnew := not found;
  if isnew and exists (select 1 from app_users where id = uid) then raise exception 'name_taken'; end if;
  if (isnew or pw <> '') and length(pw) < 4 then raise exception 'password_short'; end if;
  if rl = 'admin' and me.role <> 'admin' then raise exception 'admins_only'; end if;
  if isnew then insert into app_users(id,name,role,on_,perm,pw_hash) values (uid,nm,rl,coalesce((p->>'active')::boolean,true),p->'perms',crypt(pw,gen_salt('bf',10))) returning * into t;
  else if t.id <> uid then raise exception 'username_cannot_change'; end if;
    if t.role = 'admin' and me.role <> 'admin' then raise exception 'admins_only'; end if;
    update app_users set name = nm, role = rl, on_ = coalesce((p->>'active')::boolean,true), perm = p->'perms', updated_at = now() where id = t.id;
    if pw <> '' then update app_users set pw_hash = crypt(pw,gen_salt('bf',10)), must_change = false, fails = 0, locked_until = null where id = t.id; end if;
    select * into t from app_users where id = t.id; end if;
  if not exists (select 1 from app_users where role = 'admin' and on_) then raise exception 'need_admin'; end if;
  if not t.on_ then delete from app_sessions where user_id = t.id; end if;
  return _juser(t); end $$;
create or replace function public.app_user_delete(p_token text, p_id text) returns void language plpgsql security definer set search_path = 'public','extensions' as $$
declare me public.app_users; begin me := _sess(p_token);
  if me.role <> 'admin' then raise exception 'admins_only'; end if; if p_id = me.id then raise exception 'cannot_delete_self'; end if;
  delete from app_users where id = p_id;
  if not exists (select 1 from app_users where role = 'admin' and on_) then raise exception 'need_admin'; end if; end $$;
create or replace function public.app_change_pw(p_token text, p_old text, p_new text) returns jsonb language plpgsql security definer set search_path = 'public','extensions' as $$
declare me public.app_users; begin me := _sess(p_token);
  if me.pw_hash <> crypt(coalesce(p_old,''), me.pw_hash) then raise exception 'wrong_password'; end if;
  if length(coalesce(p_new,'')) < 4 then raise exception 'password_short'; end if;
  update app_users set pw_hash = crypt(p_new,gen_salt('bf',10)), must_change = false, updated_at = now() where id = me.id;
  delete from app_sessions where user_id = me.id and token_hash <> encode(digest(p_token,'sha256'),'hex');
  return jsonb_build_object('ok',true); end $$;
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
    if not _can_delete(me, r->>'c') then raise exception 'no_permission_delete'; end if;
    update app_docs set data = '{}'::jsonb, deleted = true, seq = nextval('app_seq'), updated_at = now(), updated_by = me.id
     where collection = r->>'c' and id = r->>'i' and not deleted; end loop;
  select coalesce(max(seq),0) into m from app_docs; return m; end $$;
create or replace function public.doc_changes(p_token text, p_since bigint, p_limit int default 3000) returns jsonb language plpgsql security definer set search_path = 'public' as $$
declare me public.app_users; r jsonb; m bigint; more boolean;
begin me := _sess(p_token);
  select coalesce(jsonb_agg(jsonb_build_object('c',collection,'i',id,'s',seq,'x',deleted,'d',data) order by seq),'[]'::jsonb), max(seq)
    into r, m from (select * from app_docs where seq > coalesce(p_since,0) and (coalesce(p_since,0) > 0 or not deleted) order by seq limit greatest(1, least(coalesce(p_limit,3000), 5000))) x;
  more := exists (select 1 from app_docs where seq > coalesce(m, p_since));
  return jsonb_build_object('rows', r, 'max', coalesce(m, p_since), 'more', more); end $$;
create or replace function public.app_backup(p_token text, p_note text) returns bigint language plpgsql security definer set search_path = 'public','extensions' as $$
declare me public.app_users; begin me := _sess(p_token); return _backup(me.id, coalesce(p_note,'Manual backup')); end $$;
create or replace function public.app_backups(p_token text) returns jsonb language plpgsql security definer set search_path = 'public','extensions' as $$
declare me public.app_users; begin me := _sess(p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'at',run_at,'by',run_by,'docs',docs_copied,'note',note) order by run_at desc) from backup_runs),'[]'::jsonb); end $$;
create or replace function public.app_restore(p_token text, p_run bigint) returns bigint language plpgsql security definer set search_path = 'public','extensions' as $$
declare me public.app_users;
begin me := _sess(p_token);
  if me.role <> 'admin' then raise exception 'admins_only'; end if;
  if not exists (select 1 from backup_runs where id = p_run) then raise exception 'not_found'; end if;
  perform _backup(me.id, 'Automatic copy before restore');
  update app_docs d set data = '{}'::jsonb, deleted = true, seq = nextval('app_seq'), updated_at = now(), updated_by = me.id
   where not d.deleted and d.collection not in ('log','history')
     and not exists (select 1 from backup_docs b where b.run_id = p_run and b.collection = d.collection and b.doc_id = d.id);
  insert into app_docs(collection,id,data,deleted,seq,updated_at,updated_by)
    select collection, doc_id, data, false, nextval('app_seq'), now(), me.id from backup_docs where run_id = p_run
  on conflict (collection,id) do update set data = excluded.data, deleted = false, seq = excluded.seq, updated_at = now(), updated_by = me.id;
  return (select max(seq) from app_docs); end $$;

revoke execute on function public.app_ping(), public.app_login(text,text), public.app_logout(text), public.app_me(text), public.app_users_list(text),
  public.app_user_save(text,jsonb), public.app_user_delete(text,text), public.app_change_pw(text,text,text), public.doc_save(text,jsonb,jsonb),
  public.doc_changes(text,bigint,int), public.app_backup(text,text), public.app_backups(text), public.app_restore(text,bigint) from public;
grant execute on function public.app_ping(), public.app_login(text,text), public.app_logout(text), public.app_me(text), public.app_users_list(text),
  public.app_user_save(text,jsonb), public.app_user_delete(text,text), public.app_change_pw(text,text,text), public.doc_save(text,jsonb,jsonb),
  public.doc_changes(text,bigint,int), public.app_backup(text,text), public.app_backups(text), public.app_restore(text,bigint) to anon, authenticated;

-- nightly backup at 02:05 Dhaka time
select cron.schedule('ma-fatema-daily-backup', '5 20 * * *', $$select public._backup('system', 'Automatic daily backup')$$);

-- Users requested by the owner. Everyone is asked to change the default password at first sign-in.
insert into public.app_users(id,name,role,perm,pw_hash,must_change) values ('fazlerabbibappy','Fazle Rabbi Bappy','admin','{}', crypt('bappy1234', gen_salt('bf',10)), true);
insert into public.app_users(id,name,role,perm,pw_hash,must_change)
  select 'user'||g, 'User '||g, 'user',
    '{"dashboard":1,"sales":2,"purchases":2,"returns":2,"payments":2,"products":2,"inventory":2,"parties":2,"expenses":2,"salary":0,"loans":0,"accounts":1,"side":0,"reports":1,"settings":0,"users":0}'::jsonb,
    crypt('bappy1234', gen_salt('bf',10)), true from generate_series(1,10) g;

-- Usernames can be changed from Users & Access (sessions follow the rename).
alter table public.app_sessions drop constraint app_sessions_user_id_fkey;
alter table public.app_sessions add constraint app_sessions_user_id_fkey foreign key (user_id) references public.app_users(id) on delete cascade on update cascade;

create or replace function public.app_user_save(p_token text, p jsonb) returns jsonb language plpgsql security definer set search_path = 'public','extensions' as $$
declare me public.app_users; t public.app_users; uid text; nm text; pw text; rl text; isnew boolean;
begin
  me := _sess(p_token);
  if not _can(me,'users',2) then raise exception 'no_permission'; end if;
  uid := lower(btrim(coalesce(p->>'username',''))); nm := btrim(coalesce(p->>'name','')); pw := coalesce(p->>'password','');
  rl := case when p->>'role' = 'admin' then 'admin' else 'user' end;
  if uid = '' or nm = '' then raise exception 'name_required'; end if;
  if uid !~ '^[a-z0-9._-]{2,40}$' then raise exception 'bad_username'; end if;
  select * into t from app_users where id = coalesce(nullif(p->>'id',''), uid);
  isnew := not found;
  if exists (select 1 from app_users where id = uid and (isnew or id <> t.id)) then raise exception 'name_taken'; end if;
  if (isnew or pw <> '') and length(pw) < 4 then raise exception 'password_short'; end if;
  if rl = 'admin' and me.role <> 'admin' then raise exception 'admins_only'; end if;
  if isnew then
    insert into app_users(id,name,role,on_,perm,pw_hash) values (uid,nm,rl,coalesce((p->>'active')::boolean,true),p->'perms',crypt(pw,gen_salt('bf',10))) returning * into t;
  else
    if t.role = 'admin' and me.role <> 'admin' then raise exception 'admins_only'; end if;
    if t.id <> uid then update app_users set id = uid where id = t.id; end if;
    update app_users set name = nm, role = rl, on_ = coalesce((p->>'active')::boolean,true), perm = p->'perms', updated_at = now() where id = uid;
    if pw <> '' then update app_users set pw_hash = crypt(pw,gen_salt('bf',10)), must_change = false, fails = 0, locked_until = null where id = uid; end if;
    select * into t from app_users where id = uid;
  end if;
  if not exists (select 1 from app_users where role = 'admin' and on_) then raise exception 'need_admin'; end if;
  if not t.on_ then delete from app_sessions where user_id = t.id; end if;
  return _juser(t);
end $$;

-- extra admin requested by the owner (change this password after first sign-in)
insert into public.app_users(id,name,role,perm,pw_hash,must_change) values ('bappy','Bappy','admin','{}', crypt('bappy', gen_salt('bf',10)), true) on conflict do nothing;
