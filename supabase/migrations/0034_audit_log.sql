-- Security (12 Dec): a protected audit log. It records who reached a patient's information, when and how: a doctor
-- opening a shared summary, a pharmacist answering, a pharmacy handling a request, a family helper's access, the
-- owner's review decisions, sharing switched on or off, and the AI using the health profile. Rows can only be added:
-- changing or deleting one is refused, and each row carries a fingerprint (SHA-256) of itself and the row before,
-- so any change made behind the database's back shows up when the chain is checked. Logging happens inside the same
-- database step as the action, so if a log row cannot be written the action fails too (fail-safe).

create table private.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default clock_timestamp(),
  actor uuid,
  actor_role text not null check (actor_role in ('patient', 'doctor', 'pharmacist', 'pharmacy', 'helper', 'admin', 'ai', 'system')),
  subject uuid,
  action text not null check (action ~ '^[a-z_]{3,40}$'),
  object_type text check (object_type is null or object_type ~ '^[a-z_]{2,30}$'),
  object_id text check (object_id is null or char_length(object_id) <= 80),
  detail jsonb check (detail is null or char_length(detail::text) <= 2000),
  prev_hash text not null,
  hash text not null
);
create index audit_log_subject_idx on private.audit_log (subject, at desc);
create index audit_log_at_idx on private.audit_log (at desc);
revoke all on private.audit_log from public, anon, authenticated;

create or replace function private.audit_block() returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception 'audit_log_is_append_only' using errcode = 'P0001';
end;
$$;
create trigger audit_log_no_change before update or delete on private.audit_log
  for each row execute function private.audit_block();
create trigger audit_log_no_truncate before truncate on private.audit_log
  for each statement execute function private.audit_block();

-- The fingerprint of one row: everything in it plus the fingerprint before it.
create or replace function private.audit_hash(p_prev text, p_at timestamptz, p_actor uuid, p_role text, p_subject uuid,
                                              p_action text, p_type text, p_id text, p_detail jsonb)
  returns text language sql immutable set search_path = ''
as $$
  select encode(sha256(convert_to(concat_ws('|',
    p_prev, (extract(epoch from p_at) * 1000000)::bigint::text, coalesce(p_actor::text, ''), p_role,
    coalesce(p_subject::text, ''), p_action, coalesce(p_type, ''), coalesce(p_id, ''), coalesce(p_detail::text, '')
  ), 'UTF8')), 'hex');
$$;

-- Adds one row. Called only from inside other database functions and triggers, never from the browser.
create or replace function private.audit(p_action text, p_role text, p_subject uuid, p_type text, p_id text, p_detail jsonb)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  prev text;
  t timestamptz := clock_timestamp();
  who uuid := (select auth.uid());
begin
  -- One writer at a time, so the chain never forks.
  perform pg_advisory_xact_lock(hashtext('biluna_audit_log'));
  select a.hash into prev from private.audit_log a order by a.id desc limit 1;
  prev := coalesce(prev, 'genesis');
  insert into private.audit_log (at, actor, actor_role, subject, action, object_type, object_id, detail, prev_hash, hash)
  values (t, who, p_role, p_subject, p_action, p_type, p_id, p_detail, prev,
          private.audit_hash(prev, t, who, p_role, p_subject, p_action, p_type, p_id, p_detail));
end;
$$;
revoke all on function private.audit(text, text, uuid, text, text, jsonb) from public, anon, authenticated;

-- ---------- What is logged ----------

-- Sharing a summary with a doctor, and the doctor's use of it.
create or replace function private.audit_share_event() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.audit(
    case new.kind when 'shared' then 'sharing_on' when 'stopped' then 'sharing_off' when 'opened' then 'doctor_opened' else 'doctor_noted' end,
    case when new.kind in ('shared', 'stopped') then 'patient' else 'doctor' end,
    new.patient_id, 'summary', new.summary_id::text,
    case when new.doctor_id is null then null else jsonb_build_object('doctor', new.doctor_id) end);
  return new;
end;
$$;
create trigger audit_share_events after insert on public.share_events
  for each row execute function private.audit_share_event();

-- A pharmacist answering a patient's question (the question is shown to pharmacists without the patient's name).
create or replace function private.audit_pharmacist_message() returns trigger language plpgsql security definer set search_path = ''
as $$
declare owner uuid;
begin
  if new.from_pharmacist then
    select q.patient_id into owner from public.pharmacist_questions q where q.id = new.question_id;
    perform private.audit('pharmacist_replied', 'pharmacist', owner, 'pharmacist_question', new.question_id::text, null);
  end if;
  return new;
end;
$$;
create trigger audit_pharmacist_messages after insert on public.pharmacist_messages
  for each row execute function private.audit_pharmacist_message();

-- A pharmacy handling a medicine list a patient sent it.
create or replace function private.audit_pharmacy_request() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform private.audit(
      case when new.status = 'cancelled' then 'request_cancelled' else 'pharmacy_' || new.status end,
      case when new.status = 'cancelled' then 'patient' else 'pharmacy' end,
      new.patient_id, 'pharmacy_request', new.id::text, jsonb_build_object('pharmacy', new.pharmacy_id));
  end if;
  return new;
end;
$$;
create trigger audit_pharmacy_requests after update on public.pharmacy_requests
  for each row execute function private.audit_pharmacy_request();

-- Family helpers: invited, accepted, removed.
create or replace function private.audit_helper() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.audit('helper_invited', 'patient', new.patient_id, 'helper', new.id::text, null);
  elsif tg_op = 'UPDATE' and new.status = 'active' and old.status is distinct from 'active' then
    perform private.audit('helper_accepted', 'helper', new.patient_id, 'helper', new.id::text, null);
  elsif tg_op = 'DELETE' then
    perform private.audit('helper_removed', case when (select auth.uid()) = old.helper_id then 'helper' else 'patient' end,
                          old.patient_id, 'helper', old.id::text, null);
  end if;
  return coalesce(new, old);
end;
$$;
create trigger audit_helpers after insert or update or delete on public.medicine_helpers
  for each row execute function private.audit_helper();

-- The owner's review decisions on doctors, pharmacists and pharmacies.
create or replace function private.audit_decision() returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  who uuid;
  kind text := tg_argv[0];
begin
  if kind = 'doctor' then who := new.doctor_id;
  elsif kind = 'pharmacist' then who := new.user_id;
  else select p.owner_id into who from public.pharmacies p where p.id = new.pharmacy_id;
  end if;
  perform private.audit('admin_' || new.decision, 'admin', who, kind, null, null);
  return new;
end;
$$;
create trigger audit_doctor_decisions after insert on private.doctor_decisions
  for each row execute function private.audit_decision('doctor');
create trigger audit_pharmacist_decisions after insert on private.pharmacist_decisions
  for each row execute function private.audit_decision('pharmacist');
create trigger audit_pharmacy_decisions after insert on private.pharmacy_decisions
  for each row execute function private.audit_decision('pharmacy');

-- The AI using the health profile, and the patient switching that on or off.
create or replace function private.audit_ai_event() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.kind = 'profile_used' then
    perform private.audit('ai_used_profile', 'ai', new.patient_id, 'health_profile', null, null);
  elsif new.kind in ('consent_on', 'consent_off', 'profile_deleted') then
    perform private.audit('profile_' || new.kind, 'patient', new.patient_id, 'health_profile', null, null);
  end if;
  return new;
end;
$$;
create trigger audit_ai_events after insert on public.ai_events
  for each row execute function private.audit_ai_event();

-- A family helper opening the medicines of the person they help (logged once a day per person; the helper's page
-- calls this, and it checks that the caller really is an active helper first).
create or replace function public.log_helper_view(p_patient uuid)
  returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null or not exists (
    select 1 from public.medicine_helpers h where h.patient_id = p_patient and h.helper_id = me and h.status = 'active'
  ) then
    raise exception 'not_helper' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from private.audit_log a
    where a.subject = p_patient and a.actor = me and a.action = 'helper_viewed'
      and a.at >= date_trunc('day', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka'
  ) then
    perform private.audit('helper_viewed', 'helper', p_patient, 'medicines', null, null);
  end if;
end;
$$;

-- Things a person does to their own account that belong in their history.
create or replace function public.log_my_action(p_action text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if p_action is null or p_action not in ('data_downloaded', 'signed_out_everywhere', 'signed_out_others', 'two_step_on', 'two_step_off', 'account_deleted') then
    raise exception 'bad_action' using errcode = 'P0001';
  end if;
  perform private.audit(p_action, 'patient', me, 'account', null, null);
end;
$$;

-- ---------- Reading the log ----------

-- "Who has seen my information": the person's own history, newest first, with a plain name for who did it.
create or replace function public.my_access_history(p_limit int default 100)
  returns table (at timestamptz, action text, actor_role text, actor_name text, by_me boolean)
  language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  return query
    select a.at, a.action, a.actor_role,
      case
        when a.actor = me then null
        when a.actor_role = 'doctor' then (select p.display_name from public.profiles p where p.id = a.actor)
        when a.actor_role = 'helper' then coalesce((select u.username from public.usernames u where u.id = a.actor),
                                                   (select p.display_name from public.profiles p where p.id = a.actor))
        when a.actor_role = 'pharmacy' then (select ph.name from public.pharmacies ph where ph.owner_id = a.actor)
        else null
      end,
      a.actor = me
    from private.audit_log a
    where a.subject = me
    order by a.at desc
    limit least(greatest(coalesce(p_limit, 100), 1), 300);
end;
$$;

-- The owner's view: recent entries and a check of the whole chain.
create or replace function public.admin_audit_recent(p_limit int default 100)
  returns table (id bigint, at timestamptz, actor_role text, action text, object_type text, subject_name text)
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  return query
    select a.id, a.at, a.actor_role, a.action, a.object_type,
      (select p.display_name from public.profiles p where p.id = a.subject)
    from private.audit_log a order by a.id desc limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;

create or replace function public.admin_verify_audit()
  returns table (total bigint, broken_at bigint)
  language plpgsql stable security definer set search_path = ''
as $$
declare
  r record;
  prev text := 'genesis';
  n bigint := 0;
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  for r in select * from private.audit_log a order by a.id loop
    n := n + 1;
    if r.prev_hash <> prev or r.hash <> private.audit_hash(r.prev_hash, r.at, r.actor, r.actor_role, r.subject, r.action,
                                                         r.object_type, r.object_id, r.detail) then
      total := n; broken_at := r.id; return next; return;
    end if;
    prev := r.hash;
  end loop;
  total := n; broken_at := null; return next;
end;
$$;

revoke all on function public.log_helper_view(uuid) from public, anon;
revoke all on function public.log_my_action(text) from public, anon;
revoke all on function public.my_access_history(int) from public, anon;
revoke all on function public.admin_audit_recent(int) from public, anon;
revoke all on function public.admin_verify_audit() from public, anon;
grant execute on function public.log_helper_view(uuid) to authenticated;
grant execute on function public.log_my_action(text) to authenticated;
grant execute on function public.my_access_history(int) to authenticated;
grant execute on function public.admin_audit_recent(int) to authenticated;
grant execute on function public.admin_verify_audit() to authenticated;
