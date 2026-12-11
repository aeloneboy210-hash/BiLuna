-- Security (12 Dec): the owner's admin powers (approving doctors, pharmacists and pharmacies, updating official data,
-- reading the audit log) need two-step sign-in. The database checks it itself: a session signed in with the password
-- alone (aal1) is not treated as the admin, even if someone learned the password.
create or replace function private.i_am_admin()
  returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.admins a where a.user_id = (select auth.uid()))
     and coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2';
$$;
