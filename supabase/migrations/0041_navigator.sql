-- BiLuna Navigator (12 Dec).
-- 1. Appointment requests to BiLuna doctors. A request stays "requested, not confirmed" until the doctor confirms a
--    time; only the doctor's confirmation makes it confirmed. The doctor sees only the patient's name, the reason
--    the patient typed and their preferences, never other health data. Every step is in the audit log.
-- 2. Saved places (hospitals, clinics, diagnostic centres, BiLuna doctors) and Navigator preferences: the person's
--    own rows only. A place's position is the place's, never the person's; BiLuna never stores where the person is.
-- All access goes through the functions below or own-row rules.

-- ---------- 1. Appointment requests ----------
create table public.appointment_requests (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  doctor_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  preferred_day date not null,
  preferred_part text not null check (preferred_part in ('morning', 'afternoon', 'evening', 'any')),
  mode text not null check (mode in ('in_person', 'online')),
  status text not null default 'requested' check (status in ('requested', 'confirmed', 'declined', 'cancelled')),
  confirmed_for timestamptz,
  doctor_note text check (doctor_note is null or char_length(doctor_note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'confirmed' or confirmed_for is not null),
  check (patient_id <> doctor_id)
);
create index appointment_requests_patient_idx on public.appointment_requests (patient_id, created_at desc);
create index appointment_requests_doctor_idx on public.appointment_requests (doctor_id, status, created_at desc);
alter table public.appointment_requests enable row level security;
revoke all on public.appointment_requests from anon, authenticated;

create or replace function public.request_appointment(p_doctor uuid, p_reason text, p_day date, p_part text, p_mode text)
  returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  why text := btrim(coalesce(p_reason, ''));
  today date := (now() at time zone 'Asia/Dhaka')::date;
  new_id uuid;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if not private.i_use_patient_side() then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  if p_doctor is null or p_doctor = me or not private.approved_doctor(p_doctor)
     or private.is_demo_account(p_doctor) <> private.i_am_demo() then
    raise exception 'no_doctor' using errcode = 'P0001';
  end if;
  if char_length(why) not between 5 and 500 then raise exception 'bad_reason' using errcode = 'P0001'; end if;
  if p_day is null or p_day < today or p_day > today + 60 then raise exception 'bad_day' using errcode = 'P0001'; end if;
  if p_part is null or p_part not in ('morning', 'afternoon', 'evening', 'any') then raise exception 'bad_part' using errcode = 'P0001'; end if;
  if p_mode is null or p_mode not in ('in_person', 'online') then raise exception 'bad_mode' using errcode = 'P0001'; end if;
  if exists (select 1 from public.appointment_requests r where r.patient_id = me and r.doctor_id = p_doctor and r.status = 'requested') then
    raise exception 'already_requested' using errcode = 'P0001';
  end if;
  if (select count(*) from public.appointment_requests r where r.patient_id = me and r.status = 'requested') >= 5 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  if (select count(*) from public.appointment_requests r where r.patient_id = me and r.created_at > now() - interval '1 day') >= 10 then
    raise exception 'limit' using errcode = 'P0001';
  end if;
  insert into public.appointment_requests (patient_id, doctor_id, reason, preferred_day, preferred_part, mode)
  values (me, p_doctor, why, p_day, p_part, p_mode)
  returning id into new_id;
  perform private.audit('appointment_requested', 'patient', me, 'appointment', new_id::text, null);
  return new_id;
end;
$$;

create or replace function public.cancel_appointment(p_id uuid)
  returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  update public.appointment_requests r set status = 'cancelled', updated_at = now()
    where r.id = p_id and r.patient_id = me and r.status in ('requested', 'confirmed');
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  perform private.audit('appointment_cancelled', 'patient', me, 'appointment', p_id::text, null);
end;
$$;

create or replace function public.my_appointments()
  returns table (id uuid, doctor_id uuid, doctor_name text, specialty text, workplace text, reason text, preferred_day date,
                 preferred_part text, mode text, status text, confirmed_for timestamptz, doctor_note text,
                 created_at timestamptz, updated_at timestamptz)
  language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  return query
    select r.id, r.doctor_id, p.display_name, d.specialty, d.workplace, r.reason, r.preferred_day, r.preferred_part, r.mode,
           r.status, r.confirmed_for, r.doctor_note, r.created_at, r.updated_at
    from public.appointment_requests r
    join public.profiles p on p.id = r.doctor_id
    left join public.doctor_details d on d.doctor_id = r.doctor_id
    where r.patient_id = me
    order by r.updated_at desc
    limit 50;
end;
$$;

create or replace function public.doctor_appointments()
  returns table (id uuid, patient_name text, reason text, preferred_day date, preferred_part text, mode text, status text,
                 confirmed_for timestamptz, doctor_note text, created_at timestamptz, updated_at timestamptz)
  language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if not private.i_am_approved_doctor() then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  return query
    select r.id, p.display_name, r.reason, r.preferred_day, r.preferred_part, r.mode, r.status, r.confirmed_for,
           r.doctor_note, r.created_at, r.updated_at
    from public.appointment_requests r
    join public.profiles p on p.id = r.patient_id
    where r.doctor_id = me and (r.status in ('requested', 'confirmed') or r.updated_at > now() - interval '30 days')
    order by (r.status = 'requested') desc, r.updated_at desc
    limit 100;
end;
$$;

create or replace function public.answer_appointment(p_id uuid, p_confirm boolean, p_at timestamptz, p_note text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  note text := nullif(btrim(coalesce(p_note, '')), '');
  who uuid;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if not private.i_am_approved_doctor() then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  if note is not null and char_length(note) > 300 then raise exception 'bad_note' using errcode = 'P0001'; end if;
  select r.patient_id into who from public.appointment_requests r
    where r.id = p_id and r.doctor_id = me and r.status in ('requested', 'confirmed');
  if who is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  if coalesce(p_confirm, false) then
    if p_at is null or p_at <= now() or p_at > now() + interval '90 days' then raise exception 'bad_time' using errcode = 'P0001'; end if;
    update public.appointment_requests r set status = 'confirmed', confirmed_for = p_at, doctor_note = note, updated_at = now()
      where r.id = p_id;
    perform private.audit('appointment_confirmed', 'doctor', who, 'appointment', p_id::text, null);
  else
    update public.appointment_requests r set status = 'declined', confirmed_for = null, doctor_note = note, updated_at = now()
      where r.id = p_id;
    perform private.audit('appointment_declined', 'doctor', who, 'appointment', p_id::text, null);
  end if;
end;
$$;

revoke all on function public.request_appointment(uuid, text, date, text, text) from public, anon;
revoke all on function public.cancel_appointment(uuid) from public, anon;
revoke all on function public.my_appointments() from public, anon;
revoke all on function public.doctor_appointments() from public, anon;
revoke all on function public.answer_appointment(uuid, boolean, timestamptz, text) from public, anon;
grant execute on function public.request_appointment(uuid, text, date, text, text) to authenticated;
grant execute on function public.cancel_appointment(uuid) to authenticated;
grant execute on function public.my_appointments() to authenticated;
grant execute on function public.doctor_appointments() to authenticated;
grant execute on function public.answer_appointment(uuid, boolean, timestamptz, text) to authenticated;

-- ---------- 2. Saved places and preferences ----------
create table public.saved_places (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('hospital', 'clinic', 'diagnostic', 'doctor')),
  ref text not null check (char_length(ref) between 1 and 80),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  address text check (address is null or char_length(address) <= 200),
  phone text check (phone is null or char_length(phone) <= 40),
  lat double precision check (lat is null or lat between 20 and 27.5),
  lon double precision check (lon is null or lon between 87.5 and 93),
  emergency boolean not null default false,
  saved_at timestamptz not null default now(),
  unique (owner_id, kind, ref)
);
alter table public.saved_places enable row level security;
revoke all on public.saved_places from anon, authenticated;
grant select, delete on public.saved_places to authenticated;
create policy "People read their own saved places" on public.saved_places for select to authenticated
  using (owner_id = (select auth.uid()) and (select private.i_use_patient_side()));
create policy "People remove their own saved places" on public.saved_places for delete to authenticated
  using (owner_id = (select auth.uid()) and (select private.i_use_patient_side()));

create or replace function public.save_place(p_kind text, p_ref text, p_name text, p_address text, p_phone text,
                                             p_lat double precision, p_lon double precision, p_emergency boolean)
  returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  new_id uuid;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if not private.i_use_patient_side() then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  if p_kind is null or p_kind not in ('hospital', 'clinic', 'diagnostic', 'doctor') then raise exception 'bad_kind' using errcode = 'P0001'; end if;
  if p_kind = 'doctor' then
    -- Only a doctor this person could see in Navigator.
    if p_ref !~ '^[0-9a-f-]{36}$' or not private.approved_doctor(p_ref::uuid) or p_ref::uuid = me
       or private.is_demo_account(p_ref::uuid) <> private.i_am_demo() then
      raise exception 'no_doctor' using errcode = 'P0001';
    end if;
  elsif p_ref is null or p_ref !~ '^(node|way|relation)/[0-9]{1,15}$' then
    raise exception 'bad_place' using errcode = 'P0001';
  end if;
  if (select count(*) from public.saved_places s where s.owner_id = me) >= 100 then raise exception 'too_many' using errcode = 'P0001'; end if;
  insert into public.saved_places (owner_id, kind, ref, name, address, phone, lat, lon, emergency)
  values (me, p_kind, p_ref, left(btrim(coalesce(p_name, '')), 120), nullif(left(btrim(coalesce(p_address, '')), 200), ''),
          nullif(left(btrim(coalesce(p_phone, '')), 40), ''),
          case when p_kind = 'doctor' then null else p_lat end, case when p_kind = 'doctor' then null else p_lon end,
          coalesce(p_emergency, false))
  on conflict (owner_id, kind, ref) do update set name = excluded.name, address = excluded.address, phone = excluded.phone,
    lat = excluded.lat, lon = excluded.lon, emergency = excluded.emergency
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.save_place(text, text, text, text, text, double precision, double precision, boolean) from public, anon;
grant execute on function public.save_place(text, text, text, text, text, double precision, double precision, boolean) to authenticated;

create table public.navigator_prefs (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  area text check (area is null or char_length(area) between 2 and 80),
  wheelchair boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.navigator_prefs enable row level security;
revoke all on public.navigator_prefs from anon, authenticated;
grant select, insert, update (owner_id, area, wheelchair, updated_at), delete on public.navigator_prefs to authenticated;
-- (0041a on the live database: the owner_id update grant was added separately, for insert-or-update.)
create policy "People read their own Navigator preferences" on public.navigator_prefs for select to authenticated
  using (owner_id = (select auth.uid()) and (select private.i_use_patient_side()));
create policy "People add their own Navigator preferences" on public.navigator_prefs for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.i_use_patient_side()));
create policy "People change their own Navigator preferences" on public.navigator_prefs for update to authenticated
  using (owner_id = (select auth.uid()) and (select private.i_use_patient_side()))
  with check (owner_id = (select auth.uid()));
create policy "People remove their own Navigator preferences" on public.navigator_prefs for delete to authenticated
  using (owner_id = (select auth.uid()));

-- ---------- My data & privacy: include Navigator ----------
create or replace function public.my_data_summary()
  returns table (kind text, n int)
  language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  return query values
    ('chats'::text, (select count(*)::int from public.conversations c where c.patient_id = me)),
    ('messages', (select count(*)::int from public.messages m join public.conversations c on c.id = m.conversation_id where c.patient_id = me)),
    ('health_profile', (select count(*)::int from public.health_profiles p where p.patient_id = me)),
    ('summaries', (select count(*)::int from public.consult_summaries s where s.patient_id = me)),
    ('active_shares', (select count(*)::int from public.summary_shares s where s.patient_id = me and s.revoked_at is null)),
    ('medicines', (select count(*)::int from public.medicines m where m.patient_id = me)),
    ('dose_records', (select count(*)::int from public.dose_logs d where d.patient_id = me)),
    ('purchases', (select count(*)::int from public.medicine_purchases p where p.patient_id = me)),
    ('helpers', (select count(*)::int from public.medicine_helpers h where h.patient_id = me)),
    ('pharmacist_questions', (select count(*)::int from public.pharmacist_questions q where q.patient_id = me)),
    ('pharmacy_requests', (select count(*)::int from public.pharmacy_requests r where r.patient_id = me)),
    ('research_projects', (select count(*)::int from public.academy_projects p where p.owner_id = me)),
    ('research_items', (select count(*)::int from public.academy_items i where i.owner_id = me)),
    ('appointments', (select count(*)::int from public.appointment_requests r where r.patient_id = me)),
    ('saved_places', (select count(*)::int from public.saved_places s where s.owner_id = me)),
    ('history_entries', (select count(*)::int from private.audit_log a where a.subject = me));
end;
$$;

create or replace function public.my_data_export()
  returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  return jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('id', p.id, 'name', p.display_name, 'role', p.role, 'created_at', p.created_at,
                                          'consented_at', p.consented_at, 'consent_version', p.consent_version)
                from public.profiles p where p.id = me),
    'username', (select u.username from public.usernames u where u.id = me),
    'health_profile', (select to_jsonb(h) - 'patient_id' from public.health_profiles h where h.patient_id = me),
    'chats', coalesce((select jsonb_agg(jsonb_build_object('title', c.title, 'created_at', c.created_at, 'messages',
                  coalesce((select jsonb_agg(jsonb_build_object('author', m.author, 'body', m.body, 'lang', m.lang, 'at', m.created_at) order by m.created_at)
                            from public.messages m where m.conversation_id = c.id), '[]'::jsonb)) order by c.created_at)
                from public.conversations c where c.patient_id = me), '[]'::jsonb),
    'doctor_summaries', coalesce((select jsonb_agg(to_jsonb(s) - 'patient_id' order by s.created_at) from public.consult_summaries s where s.patient_id = me), '[]'::jsonb),
    'shares', coalesce((select jsonb_agg(to_jsonb(s) - 'patient_id' order by s.shared_at) from public.summary_shares s where s.patient_id = me), '[]'::jsonb),
    'doctor_messages', coalesce((select jsonb_agg(to_jsonb(s) - 'patient_id' order by s.created_at) from public.share_messages s where s.patient_id = me), '[]'::jsonb),
    'medicines', coalesce((select jsonb_agg(to_jsonb(m) - 'patient_id' order by m.created_at) from public.medicines m where m.patient_id = me), '[]'::jsonb),
    'dose_records', coalesce((select jsonb_agg(to_jsonb(d) - 'patient_id' order by d.day, d.slot) from public.dose_logs d where d.patient_id = me), '[]'::jsonb),
    'purchases', coalesce((select jsonb_agg(to_jsonb(p) - 'patient_id' order by p.bought_on) from public.medicine_purchases p where p.patient_id = me), '[]'::jsonb),
    'family_helpers', coalesce((select jsonb_agg(jsonb_build_object('status', h.status, 'invited_at', h.created_at, 'accepted_at', h.accepted_at,
                  'helper', (select u.username from public.usernames u where u.id = h.helper_id)) order by h.created_at)
                from public.medicine_helpers h where h.patient_id = me), '[]'::jsonb),
    'pharmacist_questions', coalesce((select jsonb_agg(jsonb_build_object('question', q.question, 'medicines', q.medicines, 'status', q.status,
                  'asked_at', q.created_at, 'messages', coalesce((select jsonb_agg(jsonb_build_object('from_pharmacist', m.from_pharmacist, 'body', m.body, 'at', m.created_at) order by m.created_at)
                    from public.pharmacist_messages m where m.question_id = q.id), '[]'::jsonb)) order by q.created_at)
                from public.pharmacist_questions q where q.patient_id = me), '[]'::jsonb),
    'pharmacy_requests', coalesce((select jsonb_agg(jsonb_build_object('pharmacy', (select ph.name from public.pharmacies ph where ph.id = r.pharmacy_id),
                  'code', r.code, 'note', r.note, 'status', r.status, 'sent_at', r.created_at,
                  'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'amount', i.amount, 'answer', i.answer, 'price', i.price) order by i.position)
                    from public.pharmacy_request_items i where i.request_id = r.id), '[]'::jsonb)) order by r.created_at)
                from public.pharmacy_requests r where r.patient_id = me), '[]'::jsonb),
    'research_projects', coalesce((select jsonb_agg(jsonb_build_object('title', p.title, 'question', p.question, 'created_at', p.created_at,
                  'items', coalesce((select jsonb_agg(to_jsonb(i) - 'owner_id' - 'project_id' order by i.created_at) from public.academy_items i where i.project_id = p.id), '[]'::jsonb)) order by p.created_at)
                from public.academy_projects p where p.owner_id = me), '[]'::jsonb),
    'saved_discoveries', coalesce((select jsonb_agg(to_jsonb(i) - 'owner_id' - 'project_id' order by i.created_at)
                from public.academy_items i where i.owner_id = me and i.project_id is null), '[]'::jsonb),
    'appointment_requests', coalesce((select jsonb_agg(jsonb_build_object('doctor', (select p.display_name from public.profiles p where p.id = r.doctor_id),
                  'reason', r.reason, 'preferred_day', r.preferred_day, 'preferred_part', r.preferred_part, 'mode', r.mode,
                  'status', r.status, 'confirmed_for', r.confirmed_for, 'doctor_note', r.doctor_note, 'requested_at', r.created_at) order by r.created_at)
                from public.appointment_requests r where r.patient_id = me), '[]'::jsonb),
    'saved_places', coalesce((select jsonb_agg(to_jsonb(s) - 'owner_id' - 'id' order by s.saved_at) from public.saved_places s where s.owner_id = me), '[]'::jsonb),
    'navigator_preferences', (select to_jsonb(n) - 'owner_id' from public.navigator_prefs n where n.owner_id = me),
    'history', coalesce((select jsonb_agg(jsonb_build_object('at', a.at, 'action', a.action, 'by', a.actor_role, 'by_me', a.actor = me) order by a.at)
                from private.audit_log a where a.subject = me), '[]'::jsonb)
  );
end;
$$;

-- ---------- Retention: closed appointment requests go after a year ----------
create or replace function private.run_retention()
  returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  n_usage int; n_events int; n_requests int; n_questions int; n_appointments int; n_audit int; start_hash text;
begin
  delete from public.daily_usage d where d.day < (now() at time zone 'Asia/Dhaka')::date - 90;
  get diagnostics n_usage = row_count;
  delete from public.ai_events e where e.created_at < now() - interval '180 days';
  get diagnostics n_events = row_count;
  delete from public.pharmacy_requests r where r.status in ('collected', 'cancelled', 'declined') and r.updated_at < now() - interval '1 year';
  get diagnostics n_requests = row_count;
  delete from public.pharmacist_questions q where q.status = 'closed' and coalesce(q.closed_at, q.last_at) < now() - interval '1 year';
  get diagnostics n_questions = row_count;
  delete from public.appointment_requests r
    where (r.status in ('declined', 'cancelled') and r.updated_at < now() - interval '1 year')
       or (r.status = 'confirmed' and r.confirmed_for < now() - interval '1 year');
  get diagnostics n_appointments = row_count;

  perform pg_advisory_xact_lock(hashtext('biluna_audit_log'));
  perform set_config('biluna.retention', 'on', true);
  delete from private.audit_log a where a.at < now() - interval '3 years';
  get diagnostics n_audit = row_count;
  perform set_config('biluna.retention', 'off', true);
  if n_audit > 0 then
    select a.prev_hash into start_hash from private.audit_log a order by a.id limit 1;
    insert into private.app_settings (key, value) values ('audit_start_hash', coalesce(start_hash, 'genesis'))
      on conflict (key) do update set value = excluded.value;
  end if;

  perform private.audit('retention_run', 'system', null, null, null,
    jsonb_build_object('usage', n_usage, 'ai_events', n_events, 'pharmacy_requests', n_requests, 'pharmacist_questions', n_questions,
                       'appointments', n_appointments, 'audit', n_audit));
  return jsonb_build_object('usage', n_usage, 'ai_events', n_events, 'pharmacy_requests', n_requests, 'pharmacist_questions', n_questions,
                            'appointments', n_appointments, 'audit', n_audit);
end;
$$;
revoke all on function private.run_retention() from public, anon, authenticated;
