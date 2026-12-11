-- Usernames, and family-helper invitations by username delivered inside BiLuna (no email).
-- A username is unique (case ignored), 3-20 characters: a letter first, then letters, digits, "." or "_".
-- People can read only their own username. Nobody can list or search usernames; BiLuna looks one up only to deliver
-- an invitation, and the inviter is told only whether it was delivered, never the other person's name.

create table public.usernames (
  id uuid primary key references public.profiles (id) on delete cascade,
  username text not null unique check (
    username ~ '^[a-z][a-z0-9._]{2,19}$' and username !~ '[._]{2}' and username !~ '[._]$'
  ),
  updated_at timestamptz not null default now()
);
alter table public.usernames enable row level security;
revoke all on public.usernames from anon, authenticated;
grant select on public.usernames to authenticated;
create policy "People read their own username" on public.usernames for select to authenticated
  using (id = (select auth.uid()));

-- Set or change my username. Returns ok | invalid | taken | reserved.
create or replace function public.set_my_username(u text)
  returns text language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  wanted text := lower(btrim(ltrim(btrim(coalesce(u, '')), '@')));
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me) then return 'invalid'; end if;
  if wanted !~ '^[a-z][a-z0-9._]{2,19}$' or wanted ~ '[._]{2}' or wanted ~ '[._]$' then return 'invalid'; end if;
  if wanted ~ '^(admin|administrator|biluna|support|help|doctor|official|moderator|system|root|owner|dgda)' then return 'reserved'; end if;
  begin
    insert into public.usernames (id, username) values (me, wanted)
      on conflict (id) do update set username = excluded.username, updated_at = now();
  exception when unique_violation then
    return 'taken';
  end;
  return 'ok';
end;
$$;
revoke all on function public.set_my_username(text) from public, anon;
grant execute on function public.set_my_username(text) to authenticated;

-- Invitations now go to an account (helper_id) found by username; the old email column stays for invitations
-- already sent that way. Invitations are made only through invite_helper() below.
alter table public.medicine_helpers alter column helper_email drop not null;
alter table public.medicine_helpers add constraint medicine_helpers_target check (helper_email is not null or helper_id is not null);
create unique index medicine_helpers_patient_helper on public.medicine_helpers (patient_id, helper_id) where helper_id is not null;
drop trigger if exists medicine_helpers_fill on public.medicine_helpers;
revoke insert on public.medicine_helpers from authenticated;

-- Invite a family member by username. Returns ok | notFound | self | limit | exists | notAllowed.
create or replace function public.invite_helper(u text)
  returns text language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  wanted text := lower(btrim(ltrim(btrim(coalesce(u, '')), '@')));
  target uuid;
  n int;
begin
  if me is null or not (select private.i_use_patient_side()) then return 'notAllowed'; end if;
  select x.id into target from public.usernames x join public.profiles p on p.id = x.id
    where x.username = wanted and p.role in ('patient', 'doctor');
  if target is null then return 'notFound'; end if;
  if target = me then return 'self'; end if;
  if exists (select 1 from public.medicine_helpers h where h.patient_id = me and h.helper_id = target) then return 'exists'; end if;
  select count(*) into n from public.medicine_helpers where patient_id = me;
  if n >= 3 then return 'limit'; end if;
  insert into public.medicine_helpers (patient_id, helper_id, helper_email, status) values (me, target, null, 'invited');
  return 'ok';
end;
$$;
revoke all on function public.invite_helper(text) from public, anon;
grant execute on function public.invite_helper(text) to authenticated;

-- My helpers (for the patient): status and the helper's username (the patient typed it).
create or replace function public.my_helpers()
  returns table (id uuid, status text, accepted_at timestamptz, username text, email text)
  language sql stable security definer set search_path = ''
as $$
  select h.id, h.status, h.accepted_at, x.username, h.helper_email
  from public.medicine_helpers h left join public.usernames x on x.id = h.helper_id
  where h.patient_id = (select auth.uid()) and (select private.i_use_patient_side())
  order by h.created_at;
$$;
revoke all on function public.my_helpers() from public, anon;
grant execute on function public.my_helpers() to authenticated;

-- Invitations waiting for me: sent to my account, or (older ones) to my email. With the inviter's name and username.
drop function if exists public.my_helper_invites();
create function public.my_helper_invites()
  returns table (id uuid, patient_name text, patient_username text, created_at timestamptz)
  language sql stable security definer set search_path = ''
as $$
  select h.id, p.display_name, x.username, h.created_at
  from public.medicine_helpers h
  join public.profiles p on p.id = h.patient_id
  left join public.usernames x on x.id = h.patient_id
  join auth.users u on u.id = (select auth.uid())
  where h.status = 'invited' and h.patient_id <> u.id
    and (h.helper_id = u.id or (h.helper_id is null and h.helper_email = lower(u.email)))
    and (select private.i_use_patient_side())
  order by h.created_at desc
  limit 10;
$$;
revoke all on function public.my_helper_invites() from public, anon;
grant execute on function public.my_helper_invites() to authenticated;

create or replace function public.accept_helper_invite(p_id uuid)
  returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  n int;
begin
  if me is null or not (select private.i_use_patient_side()) then return false; end if;
  update public.medicine_helpers h set helper_id = me, status = 'active', accepted_at = now()
  where h.id = p_id and h.status = 'invited' and h.patient_id <> me
    and (h.helper_id = me or (h.helper_id is null and h.helper_email = (select lower(u.email) from auth.users u where u.id = me)));
  get diagnostics n = row_count;
  return n = 1;
end;
$$;

create or replace function public.decline_helper_invite(p_id uuid)
  returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  n int;
begin
  delete from public.medicine_helpers h
  where h.id = p_id and h.status = 'invited'
    and (h.helper_id = me or (h.helper_id is null and h.helper_email = (select lower(u.email) from auth.users u where u.id = me)));
  get diagnostics n = row_count;
  return n = 1;
end;
$$;

-- The people I help, with their usernames too.
drop function if exists public.people_i_help();
create function public.people_i_help()
  returns table (patient_id uuid, patient_name text, patient_username text)
  language sql stable security definer set search_path = ''
as $$
  select h.patient_id, p.display_name, x.username
  from public.medicine_helpers h join public.profiles p on p.id = h.patient_id
  left join public.usernames x on x.id = h.patient_id
  where h.helper_id = (select auth.uid()) and h.status = 'active' and (select private.i_use_patient_side())
  order by p.display_name
  limit 10;
$$;
revoke all on function public.people_i_help() from public, anon;
grant execute on function public.people_i_help() to authenticated;
