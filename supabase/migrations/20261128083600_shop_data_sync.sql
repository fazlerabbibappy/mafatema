-- One row of business data per Supabase login (the shop's cloud account)
create table if not exists public.shop_data (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null,
  version bigint not null default 1,
  updated_at timestamptz not null default now(),
  updated_by text
);
-- Daily safety snapshots
create table if not exists public.shop_backups (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  note text,
  version bigint,
  data jsonb not null
);
create index if not exists shop_backups_owner_created_idx on public.shop_backups(owner, created_at desc);
alter table public.shop_data enable row level security;
alter table public.shop_backups enable row level security;
create policy "own data select" on public.shop_data for select to authenticated using ((select auth.uid()) = owner);
create policy "own data insert" on public.shop_data for insert to authenticated with check ((select auth.uid()) = owner);
create policy "own data update" on public.shop_data for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
create policy "own backups select" on public.shop_backups for select to authenticated using ((select auth.uid()) = owner);
create policy "own backups insert" on public.shop_backups for insert to authenticated with check ((select auth.uid()) = owner);
create policy "own backups delete" on public.shop_backups for delete to authenticated using ((select auth.uid()) = owner);
revoke all on public.shop_data, public.shop_backups from anon;
grant select, insert, update on public.shop_data to authenticated;
grant select, insert, delete on public.shop_backups to authenticated;
-- Atomic save with version check (optimistic locking). Runs as the caller, so RLS applies.
create or replace function public.save_shop_data(p_data jsonb, p_version bigint, p_by text)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_new bigint;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  update public.shop_data set data = p_data, version = version + 1, updated_at = now(), updated_by = p_by
   where owner = v_uid and version = p_version returning version into v_new;
  if v_new is not null then return v_new; end if;
  if not exists (select 1 from public.shop_data where owner = v_uid) then
    insert into public.shop_data(owner, data, version, updated_by) values (v_uid, p_data, 1, p_by); return 1;
  end if;
  return -1; -- someone else saved first: caller must pull, merge and retry
end; $$;
revoke execute on function public.save_shop_data(jsonb, bigint, text) from public, anon;
grant execute on function public.save_shop_data(jsonb, bigint, text) to authenticated;
