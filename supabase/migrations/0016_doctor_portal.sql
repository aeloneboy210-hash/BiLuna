-- Healthcare Professional Portal (2 Dec). Real doctors join with their BMDC registration number and wait
-- for the owner's check. Until approved, a doctor sees no patient data and no patient sees them. Only the
-- admin (the owner's account, listed by hand below) can approve or reject, never their own account, and
-- every decision is kept. Patients get an access history of their shared summaries, written by the
-- database itself (shared, opened, note written, stopped).

-- ---------- Admins (listed by hand; not reachable through the API) ----------
create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
revoke all on private.admins from public, anon, authenticated;
insert into private.admins (user_id)
select id from auth.users where lower(email) = 'healthcare.biluna@gmail.com';

create or replace function private.i_am_admin()
  returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.admins a where a.user_id = (select auth.uid()));
$$;
revoke all on function private.i_am_admin() from public, anon;
grant execute on function private.i_am_admin() to authenticated;

-- For the screen only (shows the admin link). The rules below never trust it.
create or replace function public.am_i_admin()
  returns boolean language sql stable security definer set search_path = ''
as $$
  select private.i_am_admin();
$$;
revoke all on function public.am_i_admin() from public, anon;
grant execute on function public.am_i_admin() to authenticated;

-- ---------- Doctor details ----------
create table public.doctor_details (
  doctor_id uuid primary key references public.profiles (id) on delete cascade,
  specialty text not null check (specialty ~ '^[a-z_]{2,30}$'),
  bmdc_number text not null check (bmdc_number ~ '^[A-Z]{0,4}-?[0-9]{1,7}$'),
  workplace text not null check (char_length(btrim(workplace)) between 2 and 120),
  languages text[] not null check (cardinality(languages) between 1 and 2 and languages <@ array['en', 'bn']),
  bio text check (bio is null or char_length(bio) <= 400),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_reason text check (review_reason is null or char_length(review_reason) <= 300),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);
-- One live application per BMDC number (a rejected one may be corrected and sent again).
create unique index doctor_details_bmdc_idx on public.doctor_details (bmdc_number) where status <> 'rejected';
create index doctor_details_status_idx on public.doctor_details (status);

alter table public.doctor_details enable row level security;
revoke all on public.doctor_details from anon, authenticated;
grant select on public.doctor_details to authenticated;

create or replace function private.approved_doctor(uid uuid)
  returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.doctor_details d where d.doctor_id = uid and d.status = 'approved');
$$;
create or replace function private.i_am_approved_doctor()
  returns boolean language sql stable security definer set search_path = ''
as $$
  select private.approved_doctor((select auth.uid()));
$$;
revoke all on function private.approved_doctor(uuid), private.i_am_approved_doctor() from public, anon;
grant execute on function private.approved_doctor(uuid), private.i_am_approved_doctor() to authenticated;

create policy "Doctors read their own details"
  on public.doctor_details for select to authenticated
  using (doctor_id = (select auth.uid()));

create policy "Patients read approved doctors on their side"
  on public.doctor_details for select to authenticated
  using (
    status = 'approved'
    and (select public.my_role()) = 'patient'
    and private.is_demo_account(doctor_id) = (select private.i_am_demo())
  );

-- The shared demo doctor counts as checked (made-up details).
insert into public.doctor_details (doctor_id, specialty, bmdc_number, workplace, languages, status, submitted_at, reviewed_at)
select p.id, 'medicine', 'DEMO-1', 'BiLuna Demo Clinic (sample)', array['en', 'bn'], 'approved', now(), now()
from public.profiles p where p.role = 'doctor' and p.is_demo;

-- ---------- Joining as a doctor ----------
create or replace function public.apply_as_doctor(p_specialty text, p_bmdc text, p_workplace text, p_languages text[])
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  my_role public.app_role;
  current_status text;
  bmdc text := upper(regexp_replace(btrim(coalesce(p_bmdc, '')), '\s+', '', 'g'));
  place text := btrim(coalesce(p_workplace, ''));
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if private.i_am_demo() then raise exception 'demo_account' using errcode = 'P0001'; end if;
  select role into my_role from public.profiles where id = me;
  select status into current_status from public.doctor_details where doctor_id = me;

  if my_role = 'patient' then
    if current_status is not null then raise exception 'already_applied' using errcode = 'P0001'; end if;
    if exists (select 1 from public.conversations c where c.patient_id = me)
       or exists (select 1 from public.consult_summaries s where s.patient_id = me) then
      raise exception 'has_patient_data' using errcode = 'P0001';
    end if;
  elsif my_role = 'doctor' then
    if current_status is distinct from 'rejected' then raise exception 'already_applied' using errcode = 'P0001'; end if;
  else
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  if p_specialty is null or p_specialty !~ '^[a-z_]{2,30}$' then raise exception 'bad_specialty' using errcode = 'P0001'; end if;
  if bmdc !~ '^[A-Z]{0,4}-?[0-9]{1,7}$' then raise exception 'bad_bmdc' using errcode = 'P0001'; end if;
  if char_length(place) not between 2 and 120 then raise exception 'bad_workplace' using errcode = 'P0001'; end if;
  if p_languages is null or cardinality(p_languages) not between 1 and 2 or not (p_languages <@ array['en', 'bn']) then
    raise exception 'bad_languages' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.doctor_details d where d.bmdc_number = bmdc and d.status <> 'rejected' and d.doctor_id <> me) then
    raise exception 'bmdc_taken' using errcode = 'P0001';
  end if;

  insert into public.doctor_details (doctor_id, specialty, bmdc_number, workplace, languages, status, submitted_at, reviewed_at, review_reason)
  values (me, p_specialty, bmdc, place, p_languages, 'pending', now(), null, null)
  on conflict (doctor_id) do update
    set specialty = excluded.specialty, bmdc_number = excluded.bmdc_number, workplace = excluded.workplace,
        languages = excluded.languages, status = 'pending', submitted_at = now(), reviewed_at = null, review_reason = null;
  update public.profiles set role = 'doctor' where id = me;
end;
$$;

create or replace function public.update_my_doctor_profile(p_workplace text, p_languages text[], p_bio text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  place text := btrim(coalesce(p_workplace, ''));
  note text := nullif(btrim(coalesce(p_bio, '')), '');
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if private.i_am_demo() then raise exception 'demo_account' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.doctor_details d where d.doctor_id = me) then raise exception 'not_a_doctor' using errcode = 'P0001'; end if;
  if char_length(place) not between 2 and 120 then raise exception 'bad_workplace' using errcode = 'P0001'; end if;
  if p_languages is null or cardinality(p_languages) not between 1 and 2 or not (p_languages <@ array['en', 'bn']) then
    raise exception 'bad_languages' using errcode = 'P0001';
  end if;
  if note is not null and char_length(note) > 400 then raise exception 'bad_bio' using errcode = 'P0001'; end if;
  update public.doctor_details set workplace = place, languages = p_languages, bio = note where doctor_id = me;
end;
$$;

-- ---------- The admin's check ----------
create table private.doctor_decisions (
  id bigint generated always as identity primary key,
  doctor_id uuid not null,
  admin_id uuid not null,
  decision text not null check (decision in ('approved', 'rejected')),
  reason text,
  bmdc_number text,
  decided_at timestamptz not null default now()
);
revoke all on private.doctor_decisions from public, anon, authenticated;

create or replace function public.admin_doctors()
  returns table (
    doctor_id uuid, name text, email text, specialty text, bmdc_number text, workplace text, languages text[],
    status text, review_reason text, submitted_at timestamptz, reviewed_at timestamptz
  )
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  return query
    select d.doctor_id, p.display_name, u.email::text, d.specialty, d.bmdc_number, d.workplace, d.languages,
           d.status, d.review_reason, d.submitted_at, d.reviewed_at
    from public.doctor_details d
    join public.profiles p on p.id = d.doctor_id
    join auth.users u on u.id = d.doctor_id
    where not p.is_demo
    order by (d.status = 'pending') desc, d.submitted_at desc;
end;
$$;

create or replace function public.review_doctor(p_doctor uuid, p_decision text, p_reason text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  why text := nullif(btrim(coalesce(p_reason, '')), '');
  number text;
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  if p_doctor = me then raise exception 'not_yourself' using errcode = 'P0001'; end if;
  if p_decision not in ('approved', 'rejected') then raise exception 'bad_decision' using errcode = 'P0001'; end if;
  if p_decision = 'rejected' and why is null then raise exception 'reason_needed' using errcode = 'P0001'; end if;
  if why is not null and char_length(why) > 300 then raise exception 'bad_reason' using errcode = 'P0001'; end if;
  update public.doctor_details
    set status = p_decision, review_reason = why, reviewed_at = now()
    where doctor_id = p_doctor and not private.is_demo_account(p_doctor)
    returning bmdc_number into number;
  if number is null then raise exception 'no_such_doctor' using errcode = 'P0001'; end if;
  if p_decision = 'rejected' then
    update public.summary_shares set revoked_at = now() where doctor_id = p_doctor and revoked_at is null;
  end if;
  insert into private.doctor_decisions (doctor_id, admin_id, decision, reason, bmdc_number)
  values (p_doctor, me, p_decision, why, number);
end;
$$;

revoke all on function public.apply_as_doctor(text, text, text, text[]), public.update_my_doctor_profile(text, text[], text),
  public.admin_doctors(), public.review_doctor(uuid, text, text) from public, anon;
grant execute on function public.apply_as_doctor(text, text, text, text[]), public.update_my_doctor_profile(text, text[], text),
  public.admin_doctors(), public.review_doctor(uuid, text, text) to authenticated;

-- ---------- Unchecked doctors see nothing ----------
create policy "Only checked doctors" on public.consult_summaries as restrictive for all to authenticated
  using ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()))
  with check ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()));
create policy "Only checked doctors" on public.summary_shares as restrictive for all to authenticated
  using ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()))
  with check ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()));
create policy "Only checked doctors" on public.summary_reviews as restrictive for all to authenticated
  using ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()))
  with check ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()));

drop policy "Patients see doctors to share with" on public.profiles;
create policy "Patients see doctors to share with"
  on public.profiles for select to authenticated
  using (
    role = 'doctor'
    and (select public.my_role()) = 'patient'
    and is_demo = (select private.i_am_demo())
    and private.approved_doctor(id)
  );

drop policy "Patients share their own summaries with a doctor" on public.summary_shares;
create policy "Patients share their own summaries with a doctor"
  on public.summary_shares for insert to authenticated
  with check (
    patient_id = (select auth.uid())
    and (select public.my_role()) = 'patient'
    and revoked_at is null
    and private.owns_summary(summary_id)
    and exists (select 1 from public.profiles p where p.id = doctor_id and p.role = 'doctor')
    and private.is_demo_account(doctor_id) = (select private.i_am_demo())
    and private.approved_doctor(doctor_id)
  );

-- ---------- Access history (written only by the database) ----------
create table public.share_events (
  id bigint generated always as identity primary key,
  summary_id uuid not null references public.consult_summaries (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  doctor_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('shared', 'opened', 'noted', 'stopped')),
  at timestamptz not null default now()
);
create index share_events_patient_idx on public.share_events (patient_id, at desc);
create index share_events_summary_idx on public.share_events (summary_id, at desc);

alter table public.share_events enable row level security;
revoke all on public.share_events from anon, authenticated;
grant select on public.share_events to authenticated;

create policy "Patients read the history of their own summaries"
  on public.share_events for select to authenticated
  using (patient_id = (select auth.uid()) and (select public.my_role()) = 'patient');

create or replace function private.log_share()
  returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.share_events (summary_id, patient_id, doctor_id, kind) values (new.summary_id, new.patient_id, new.doctor_id, 'shared');
  elsif old.revoked_at is null and new.revoked_at is not null then
    insert into public.share_events (summary_id, patient_id, doctor_id, kind) values (new.summary_id, new.patient_id, new.doctor_id, 'stopped');
  end if;
  return null;
end;
$$;
create or replace function private.log_review()
  returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.share_events (summary_id, patient_id, doctor_id, kind) values (new.summary_id, new.patient_id, new.doctor_id, 'noted');
  return null;
end;
$$;
revoke all on function private.log_share(), private.log_review() from public, anon, authenticated;

create trigger summary_shares_log after insert or update of revoked_at on public.summary_shares
  for each row execute function private.log_share();
create trigger summary_reviews_log after insert or update of body on public.summary_reviews
  for each row execute function private.log_review();

create or replace function public.record_summary_opened(sid uuid)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  owner uuid;
begin
  if me is null or not private.i_am_approved_doctor() or not private.summary_shared_with_me(sid) then return; end if;
  if exists (select 1 from public.share_events e where e.summary_id = sid and e.doctor_id = me and e.kind = 'opened' and e.at > now() - interval '30 minutes') then
    return;
  end if;
  select patient_id into owner from public.consult_summaries where id = sid;
  insert into public.share_events (summary_id, patient_id, doctor_id, kind) values (sid, owner, me, 'opened');
end;
$$;
revoke all on function public.record_summary_opened(uuid) from public, anon;
grant execute on function public.record_summary_opened(uuid) to authenticated;
