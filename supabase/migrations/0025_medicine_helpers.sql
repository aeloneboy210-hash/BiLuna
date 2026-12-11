-- Family helper (caregiver access) for BiLuna Medicine.
-- A patient invites a family member by email. That person, signed in to BiLuna with that email, accepts. From then
-- on they can see the patient's medicine list and recent doses and record doses; nothing else (no costs, no chats,
-- no editing or deleting medicines). The patient can remove a helper at any time; a helper can leave at any time.
-- Every dose a helper records is marked with who recorded it.

create table public.medicine_helpers (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  helper_email text not null check (char_length(helper_email) between 3 and 254 and helper_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  helper_id uuid references public.profiles (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'active')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (patient_id, helper_email)
);
create index medicine_helpers_helper_idx on public.medicine_helpers (helper_id) where status = 'active';
create index medicine_helpers_email_idx on public.medicine_helpers (helper_email) where status = 'invited';

alter table public.medicine_helpers enable row level security;
revoke all on public.medicine_helpers from anon, authenticated;
grant select, delete on public.medicine_helpers to authenticated;
grant insert (helper_email) on public.medicine_helpers to authenticated;

create policy "Patients see and remove their helpers"
  on public.medicine_helpers for all to authenticated
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()))
  with check (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

create policy "Helpers see and leave their own help"
  on public.medicine_helpers for select to authenticated
  using (helper_id = (select auth.uid()) and status = 'active');

create policy "Helpers can leave"
  on public.medicine_helpers for delete to authenticated
  using (helper_id = (select auth.uid()));

/** Is the signed-in person an active helper of this patient? */
create or replace function private.i_help(p_patient uuid)
  returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.medicine_helpers h
    where h.patient_id = p_patient and h.helper_id = (select auth.uid()) and h.status = 'active'
  ) and (select private.i_use_patient_side());
$$;
revoke all on function private.i_help(uuid) from public;
grant execute on function private.i_help(uuid) to authenticated;

-- The database fills in whose invite it is, keeps the email tidy, refuses inviting yourself, caps at 3 helpers.
create or replace function private.fill_medicine_helper()
  returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  my_email text;
  n int;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select lower(u.email) into my_email from auth.users u where u.id = me;
  new.patient_id := me;
  new.helper_email := lower(btrim(new.helper_email));
  new.helper_id := null;
  new.status := 'invited';
  new.created_at := now();
  new.accepted_at := null;
  if new.helper_email = my_email then raise exception 'not_yourself' using errcode = 'P0001'; end if;
  select count(*) into n from public.medicine_helpers where patient_id = me;
  if n >= 3 then raise exception 'helper_limit' using errcode = 'P0001'; end if;
  return new;
end;
$$;
revoke all on function private.fill_medicine_helper() from public, anon, authenticated;
create trigger medicine_helpers_fill before insert on public.medicine_helpers
  for each row execute function private.fill_medicine_helper();

-- Invitations waiting for the signed-in person (by their account email), with the inviter's name.
create or replace function public.my_helper_invites()
  returns table (id uuid, patient_name text, created_at timestamptz)
  language sql stable security definer set search_path = ''
as $$
  select h.id, p.display_name, h.created_at
  from public.medicine_helpers h
  join public.profiles p on p.id = h.patient_id
  join auth.users u on u.id = (select auth.uid())
  where h.status = 'invited' and h.helper_email = lower(u.email) and h.patient_id <> u.id
    and (select private.i_use_patient_side())
  order by h.created_at desc
  limit 10;
$$;
revoke all on function public.my_helper_invites() from public, anon;
grant execute on function public.my_helper_invites() to authenticated;

-- Accept an invitation sent to my email.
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
    and h.helper_email = (select lower(u.email) from auth.users u where u.id = me);
  get diagnostics n = row_count;
  return n = 1;
end;
$$;
revoke all on function public.accept_helper_invite(uuid) from public, anon;
grant execute on function public.accept_helper_invite(uuid) to authenticated;

-- Decline an invitation sent to my email (it is removed).
create or replace function public.decline_helper_invite(p_id uuid)
  returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  n int;
begin
  delete from public.medicine_helpers h
  where h.id = p_id and h.status = 'invited'
    and h.helper_email = (select lower(u.email) from auth.users u where u.id = (select auth.uid()));
  get diagnostics n = row_count;
  return n = 1;
end;
$$;
revoke all on function public.decline_helper_invite(uuid) from public, anon;
grant execute on function public.decline_helper_invite(uuid) to authenticated;

-- The people I help, with their names (for the helper's page).
create or replace function public.people_i_help()
  returns table (patient_id uuid, patient_name text)
  language sql stable security definer set search_path = ''
as $$
  select h.patient_id, p.display_name
  from public.medicine_helpers h join public.profiles p on p.id = h.patient_id
  where h.helper_id = (select auth.uid()) and h.status = 'active' and (select private.i_use_patient_side())
  order by p.display_name
  limit 10;
$$;
revoke all on function public.people_i_help() from public, anon;
grant execute on function public.people_i_help() to authenticated;

-- Helpers can read the medicine list and dose records of the people they help.
create policy "Helpers read the medicines of people they help"
  on public.medicines for select to authenticated
  using ((select private.i_help(patient_id)));

create policy "Helpers read the doses of people they help"
  on public.dose_logs for select to authenticated
  using ((select private.i_help(patient_id)));

create policy "Helpers record doses for people they help"
  on public.dose_logs for insert to authenticated
  with check ((select private.i_help(patient_id)));

create policy "Helpers change doses for people they help"
  on public.dose_logs for update to authenticated
  using ((select private.i_help(patient_id)))
  with check ((select private.i_help(patient_id)));

-- Who recorded each dose: the patient or a helper.
alter table public.dose_logs add column recorded_by uuid references public.profiles (id) on delete set null;

create or replace function private.fill_dose_log()
  returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  owner uuid;
  today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' then
    select m.patient_id into owner from public.medicines m where m.id = new.medicine_id;
    if owner is null or not (owner = me or exists (
      select 1 from public.medicine_helpers h where h.patient_id = owner and h.helper_id = me and h.status = 'active'
    )) then
      raise exception 'not_allowed' using errcode = 'P0001';
    end if;
    new.patient_id := owner;
    if new.day > today or new.day < today - 7 then raise exception 'bad_day' using errcode = 'P0001'; end if;
  else
    new.patient_id := old.patient_id;
    new.medicine_id := old.medicine_id;
    new.day := old.day;
    new.slot := old.slot;
  end if;
  new.recorded_by := me;
  new.updated_at := now();
  return new;
end;
$$;
