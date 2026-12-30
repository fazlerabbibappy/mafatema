-- Sign-in screen: list active usernames (no passwords or other data)
create or replace function public.app_login_names() returns jsonb language sql stable security definer set search_path = 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('u',id,'n',name,'r',role) order by (role='admin') desc, id),'[]'::jsonb) from public.app_users where on_ $$;
revoke execute on function public.app_login_names() from public;
grant execute on function public.app_login_names() to anon, authenticated;
