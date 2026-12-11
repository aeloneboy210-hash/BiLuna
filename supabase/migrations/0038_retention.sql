-- Security (12 Dec): data retention. Every night (02:30 Dhaka time) BiLuna deletes technical records it no longer
-- needs. Things a person made (chats, profile, medicines, research…) stay until they delete them or their account.
--   AI usage counts: 90 days · AI activity records: 180 days
--   finished pharmacy lists and closed pharmacist questions: 1 year · access history (audit log): 3 years
-- The audit log stays append-only for everyone else: only this job may remove rows, and only rows older than 3 years.
-- The fingerprint of the newest removed row is kept, so the chain can still be checked from where it now starts.

create extension if not exists pg_cron with schema pg_catalog;

create or replace function private.audit_block() returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and current_setting('biluna.retention', true) = 'on' and old.at < now() - interval '3 years' then
    return old;
  end if;
  raise exception 'audit_log_is_append_only' using errcode = 'P0001';
end;
$$;

create or replace function private.run_retention()
  returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  n_usage int; n_events int; n_requests int; n_questions int; n_audit int; start_hash text;
begin
  delete from public.daily_usage d where d.day < (now() at time zone 'Asia/Dhaka')::date - 90;
  get diagnostics n_usage = row_count;
  delete from public.ai_events e where e.created_at < now() - interval '180 days';
  get diagnostics n_events = row_count;
  delete from public.pharmacy_requests r where r.status in ('collected', 'cancelled', 'declined') and r.updated_at < now() - interval '1 year';
  get diagnostics n_requests = row_count;
  delete from public.pharmacist_questions q where q.status = 'closed' and coalesce(q.closed_at, q.last_at) < now() - interval '1 year';
  get diagnostics n_questions = row_count;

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
    jsonb_build_object('usage', n_usage, 'ai_events', n_events, 'pharmacy_requests', n_requests, 'pharmacist_questions', n_questions, 'audit', n_audit));
  return jsonb_build_object('usage', n_usage, 'ai_events', n_events, 'pharmacy_requests', n_requests, 'pharmacist_questions', n_questions, 'audit', n_audit);
end;
$$;
revoke all on function private.run_retention() from public, anon, authenticated;

-- The chain check starts from the kept fingerprint once old rows have been removed.
create or replace function public.admin_verify_audit()
  returns table (total bigint, broken_at bigint)
  language plpgsql stable security definer set search_path = ''
as $$
declare
  r record;
  prev text := coalesce((select s.value from private.app_settings s where s.key = 'audit_start_hash'), 'genesis');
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

select cron.schedule('biluna-retention', '30 20 * * *', 'select private.run_retention()');
