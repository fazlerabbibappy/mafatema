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
