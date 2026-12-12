-- Security (12 Dec), four additions:
-- 1. Refused attempts are recorded. A refusal cancels its own database step, so BiLuna's server records it straight
--    after, through log_refusal (at most 30 a person an hour, so the log cannot be flooded).
-- 2. Off switches for outside services (the AI service, research papers, the encyclopedia, DGDA updates, the map).
--    Only the owner, with two-step sign-in, can switch one; every change is in the audit log. Everyone can read them,
--    so BiLuna knows to stop using a suspended service.
-- 3. A visible BiLuna ID for every account (BL- and 10 characters from the account's own unique id).
-- 4. Reporting a mistake in one's record: the patient reports, the owner reviews; both steps are in the audit log.

-- 1. Refused attempts ----------------------------------------------------------------------------------------------
create or replace function public.log_refusal(p_function text, p_code text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then return; end if;
  if p_function is null or p_function !~ '^[a-z_]{3,60}$' then return; end if;
  if p_code is null or p_code not in ('not_allowed', 'not_admin', 'not_signed_in', 'not_pharmacist', 'not_pharmacy', 'not_helper', 'not_a_doctor', 'not_yourself') then
    return;
  end if;
  if (select count(*) from private.audit_log a where a.actor = me and a.action = 'access_refused' and a.at > now() - interval '1 hour') >= 30 then
    return;
  end if;
  perform private.audit('access_refused', 'patient', null, 'function', p_function, jsonb_build_object('code', p_code));
end;
$$;
revoke all on function public.log_refusal(text, text) from public, anon;
grant execute on function public.log_refusal(text, text) to authenticated;

-- The owner's view now also names who did it and shows short details (such as which request was refused).
drop function if exists public.admin_audit_recent(int);
create or replace function public.admin_audit_recent(p_limit int default 100)
  returns table (id bigint, at timestamptz, actor_role text, action text, object_type text, object_id text,
                 subject_name text, actor_name text, detail jsonb)
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  return query
    select a.id, a.at, a.actor_role, a.action, a.object_type, a.object_id,
      (select p.display_name from public.profiles p where p.id = a.subject),
      (select p.display_name from public.profiles p where p.id = a.actor),
      a.detail
    from private.audit_log a order by a.id desc limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;
revoke all on function public.admin_audit_recent(int) from public, anon;
grant execute on function public.admin_audit_recent(int) to authenticated;

-- 2. Off switches ------------------------------------------------------------------------------------------------
create table public.service_switches (
  service text primary key check (service in ('ai', 'papers', 'encyclopedia', 'dgda', 'maps')),
  suspended boolean not null default false,
  reason text check (reason is null or char_length(reason) <= 300),
  changed_at timestamptz,
  changed_by uuid references auth.users (id) on delete set null
);
insert into public.service_switches (service) values ('ai'), ('papers'), ('encyclopedia'), ('dgda'), ('maps');
alter table public.service_switches enable row level security;
create policy "anyone can read the service switches" on public.service_switches for select to anon, authenticated using (true);
revoke all on public.service_switches from anon, authenticated;
grant select (service, suspended, changed_at) on public.service_switches to anon, authenticated;

create or replace function public.set_service_switch(p_service text, p_suspended boolean, p_reason text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare r text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  if r is not null and char_length(r) > 300 then raise exception 'bad_reason' using errcode = 'P0001'; end if;
  update public.service_switches s
    set suspended = coalesce(p_suspended, false), reason = r, changed_at = now(), changed_by = (select auth.uid())
    where s.service = p_service;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  perform private.audit(case when p_suspended then 'service_suspended' else 'service_resumed' end, 'admin', null, 'service', p_service,
                        case when r is null then null else jsonb_build_object('reason', r) end);
end;
$$;

create or replace function public.admin_service_switches()
  returns table (service text, suspended boolean, reason text, changed_at timestamptz)
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  return query select s.service, s.suspended, s.reason, s.changed_at from public.service_switches s order by s.service;
end;
$$;
revoke all on function public.set_service_switch(text, boolean, text) from public, anon;
revoke all on function public.admin_service_switches() from public, anon;
grant execute on function public.set_service_switch(text, boolean, text) to authenticated;
grant execute on function public.admin_service_switches() to authenticated;

-- 3. BiLuna ID --------------------------------------------------------------------------------------------------
alter table public.profiles
  add column biluna_id text generated always as ('BL-' || upper(substr(replace(id::text, '-', ''), 1, 10))) stored;
create unique index profiles_biluna_id_idx on public.profiles (biluna_id);

create or replace function public.my_biluna_id()
  returns text language sql stable security definer set search_path = ''
as $$ select p.biluna_id from public.profiles p where p.id = (select auth.uid()); $$;
revoke all on function public.my_biluna_id() from public, anon;
grant execute on function public.my_biluna_id() to authenticated;

-- 4. Reporting a mistake in one's record -------------------------------------------------------------------------
create table public.record_reports (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users (id) on delete cascade,
  about text not null check (about in ('doctor_note', 'pharmacist_answer', 'pharmacy_answer', 'medicine', 'health_profile', 'chat', 'other')),
  details text not null check (char_length(details) between 10 and 1000),
  status text not null default 'open' check (status in ('open', 'fixed', 'not_changed')),
  owner_note text check (owner_note is null or char_length(owner_note) <= 500),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index record_reports_patient_idx on public.record_reports (patient_id, created_at desc);
alter table public.record_reports enable row level security;
revoke all on public.record_reports from anon, authenticated;

create or replace function public.report_record_mistake(p_about text, p_details text)
  returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  d text := btrim(coalesce(p_details, ''));
  out_id uuid;
begin
  if me is null or not coalesce((select private.i_use_patient_side()), false) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if (select private.i_am_demo()) then raise exception 'demo_account' using errcode = 'P0001'; end if;
  if p_about is null or p_about not in ('doctor_note', 'pharmacist_answer', 'pharmacy_answer', 'medicine', 'health_profile', 'chat', 'other') then
    raise exception 'bad_about' using errcode = 'P0001';
  end if;
  if char_length(d) not between 10 and 1000 then raise exception 'bad_details' using errcode = 'P0001'; end if;
  if (select count(*) from public.record_reports r where r.patient_id = me and r.status = 'open') >= 5
     or (select count(*) from public.record_reports r where r.patient_id = me and r.created_at > now() - interval '1 day') >= 10 then
    raise exception 'limit' using errcode = 'P0001';
  end if;
  insert into public.record_reports (patient_id, about, details) values (me, p_about, d) returning id into out_id;
  perform private.audit('record_reported', 'patient', me, 'record_report', out_id::text, jsonb_build_object('about', p_about));
  return out_id;
end;
$$;

create or replace function public.my_record_reports()
  returns table (id uuid, about text, details text, status text, owner_note text, created_at timestamptz, decided_at timestamptz)
  language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  return query select r.id, r.about, r.details, r.status, r.owner_note, r.created_at, r.decided_at
    from public.record_reports r where r.patient_id = me order by r.created_at desc limit 50;
end;
$$;

create or replace function public.admin_record_reports()
  returns table (id uuid, patient_name text, biluna_id text, about text, details text, status text, owner_note text,
                 created_at timestamptz, decided_at timestamptz)
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  return query select r.id, p.display_name, p.biluna_id, r.about, r.details, r.status, r.owner_note, r.created_at, r.decided_at
    from public.record_reports r left join public.profiles p on p.id = r.patient_id
    order by (r.status = 'open') desc, r.created_at desc limit 200;
end;
$$;

create or replace function public.decide_record_report(p_id uuid, p_status text, p_note text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  n text := nullif(btrim(coalesce(p_note, '')), '');
  who uuid;
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  if p_status is null or p_status not in ('fixed', 'not_changed') then raise exception 'bad_status' using errcode = 'P0001'; end if;
  if n is not null and char_length(n) > 500 then raise exception 'bad_note' using errcode = 'P0001'; end if;
  update public.record_reports r set status = p_status, owner_note = n, decided_at = now()
    where r.id = p_id returning r.patient_id into who;
  if who is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  perform private.audit(case when p_status = 'fixed' then 'record_report_fixed' else 'record_report_kept' end, 'admin', who,
                        'record_report', p_id::text, null);
end;
$$;

revoke all on function public.report_record_mistake(text, text) from public, anon;
revoke all on function public.my_record_reports() from public, anon;
revoke all on function public.admin_record_reports() from public, anon;
revoke all on function public.decide_record_report(uuid, text, text) from public, anon;
grant execute on function public.report_record_mistake(text, text) to authenticated;
grant execute on function public.my_record_reports() to authenticated;
grant execute on function public.admin_record_reports() to authenticated;
grant execute on function public.decide_record_report(uuid, text, text) to authenticated;
