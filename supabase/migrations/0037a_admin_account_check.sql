-- For the screen: whether this account is the admin at all, so the owner's page can ask for two-step sign-in
-- (applied before 0037, which makes the admin powers themselves need two-step sign-in).
create or replace function public.am_i_admin_account()
  returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.admins a where a.user_id = (select auth.uid()));
$$;
revoke all on function public.am_i_admin_account() from public, anon;
grant execute on function public.am_i_admin_account() to authenticated;
