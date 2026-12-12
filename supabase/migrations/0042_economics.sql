-- BiLuna Economics (12 Dec).
-- 1. My health expenses: what a person spent on doctors, tests, hospital stays, transport and other care, as they
--    typed it, with an optional monthly budget. Own rows only. Medicines are not entered here: their costs come from
--    the person's BiLuna Medicine purchase records, so nothing is counted twice.
-- 2. BiLuna finances: the owner's record of money in and out, and the free AI allowance used each day (totals only,
--    never a person). Only the owner with two-step sign-in; every change is in the audit log.

-- ---------- 1. Health expenses and budget ----------
create table public.health_expenses (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  spent_on date not null,
  kind text not null check (kind in ('doctor', 'test', 'hospital', 'transport', 'other')),
  amount numeric(10, 2) not null check (amount > 0 and amount <= 10000000),
  note text not null default '' check (char_length(note) <= 120),
  created_at timestamptz not null default now()
);
create index health_expenses_patient_idx on public.health_expenses (patient_id, spent_on desc);
alter table public.health_expenses enable row level security;
revoke all on public.health_expenses from anon, authenticated;
grant select, delete on public.health_expenses to authenticated;
create policy "People read their own health expenses" on public.health_expenses for select to authenticated
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));
create policy "People remove their own health expenses" on public.health_expenses for delete to authenticated
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

create or replace function public.add_health_expense(p_day date, p_kind text, p_amount numeric, p_note text)
  returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  today date := (now() at time zone 'Asia/Dhaka')::date;
  note text := left(btrim(regexp_replace(coalesce(p_note, ''), '\s+', ' ', 'g')), 120);
  new_id uuid;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if not private.i_use_patient_side() then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  if p_day is null or p_day > today or p_day < today - 3650 then raise exception 'bad_day' using errcode = 'P0001'; end if;
  if p_kind is null or p_kind not in ('doctor', 'test', 'hospital', 'transport', 'other') then raise exception 'bad_kind' using errcode = 'P0001'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 then raise exception 'bad_amount' using errcode = 'P0001'; end if;
  if (select count(*) from public.health_expenses e where e.patient_id = me and e.created_at > now() - interval '1 day') >= 50 then
    raise exception 'limit' using errcode = 'P0001';
  end if;
  if (select count(*) from public.health_expenses e where e.patient_id = me) >= 3000 then raise exception 'too_many' using errcode = 'P0001'; end if;
  insert into public.health_expenses (patient_id, spent_on, kind, amount, note)
  values (me, p_day, p_kind, round(p_amount, 2), note)
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.add_health_expense(date, text, numeric, text) from public, anon;
grant execute on function public.add_health_expense(date, text, numeric, text) to authenticated;

create table public.health_budget (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  monthly numeric(10, 2) not null check (monthly > 0 and monthly <= 10000000),
  updated_at timestamptz not null default now()
);
alter table public.health_budget enable row level security;
revoke all on public.health_budget from anon, authenticated;
grant select, insert, update (owner_id, monthly, updated_at), delete on public.health_budget to authenticated;
create policy "People read their own health budget" on public.health_budget for select to authenticated
  using (owner_id = (select auth.uid()) and (select private.i_use_patient_side()));
create policy "People add their own health budget" on public.health_budget for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.i_use_patient_side()));
create policy "People change their own health budget" on public.health_budget for update to authenticated
  using (owner_id = (select auth.uid()) and (select private.i_use_patient_side()))
  with check (owner_id = (select auth.uid()));
create policy "People remove their own health budget" on public.health_budget for delete to authenticated
  using (owner_id = (select auth.uid()));

-- ---------- 2. BiLuna finances (owner only) ----------
create table public.biluna_ledger (
  id bigint generated always as identity primary key,
  day date not null,
  direction text not null check (direction in ('in', 'out')),
  category text not null check (category in ('donation', 'grant', 'prize', 'service', 'hosting', 'ai', 'domain', 'other')),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 1000000000),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
alter table public.biluna_ledger enable row level security;
revoke all on public.biluna_ledger from anon, authenticated;

create or replace function public.admin_ledger()
  returns table (id bigint, day date, direction text, category text, amount numeric, note text, created_at timestamptz)
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  return query select l.id, l.day, l.direction, l.category, l.amount, l.note, l.created_at
    from public.biluna_ledger l order by l.day desc, l.id desc limit 1000;
end;
$$;

create or replace function public.add_ledger_entry(p_day date, p_direction text, p_category text, p_amount numeric, p_note text)
  returns bigint language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Dhaka')::date;
  new_id bigint;
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  if p_day is null or p_day > today + 366 or p_day < date '2026-01-01' then raise exception 'bad_day' using errcode = 'P0001'; end if;
  if p_direction is null or p_direction not in ('in', 'out') then raise exception 'bad_direction' using errcode = 'P0001'; end if;
  if p_category is null or p_category not in ('donation', 'grant', 'prize', 'service', 'hosting', 'ai', 'domain', 'other') then
    raise exception 'bad_category' using errcode = 'P0001';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000000000 then raise exception 'bad_amount' using errcode = 'P0001'; end if;
  insert into public.biluna_ledger (day, direction, category, amount, note)
  values (p_day, p_direction, p_category, round(p_amount, 2), left(btrim(coalesce(p_note, '')), 200))
  returning id into new_id;
  perform private.audit('ledger_added', 'admin', null, 'ledger', new_id::text,
    jsonb_build_object('direction', p_direction, 'category', p_category, 'amount', round(p_amount, 2)));
  return new_id;
end;
$$;

create or replace function public.delete_ledger_entry(p_id bigint)
  returns void language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  delete from public.biluna_ledger l where l.id = p_id returning l.direction, l.category, l.amount into r;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  perform private.audit('ledger_removed', 'admin', null, 'ledger', p_id::text,
    jsonb_build_object('direction', r.direction, 'category', r.category, 'amount', r.amount));
end;
$$;

-- The free AI allowance used per day: how many people and how many messages, never who.
create or replace function public.admin_free_usage(p_days int default 14)
  returns table (day date, people int, messages int)
  language plpgsql stable security definer set search_path = ''
as $$
declare today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  return query
    select d.day, count(*)::int, coalesce(sum(d.sent), 0)::int
    from public.daily_usage d
    where d.day > today - least(greatest(coalesce(p_days, 14), 1), 90)
    group by d.day order by d.day desc;
end;
$$;

revoke all on function public.admin_ledger(), public.add_ledger_entry(date, text, text, numeric, text),
  public.delete_ledger_entry(bigint), public.admin_free_usage(int) from public, anon;
grant execute on function public.admin_ledger(), public.add_ledger_entry(date, text, text, numeric, text),
  public.delete_ledger_entry(bigint), public.admin_free_usage(int) to authenticated;

-- ---------- My data & privacy: include health expenses and budget ----------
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
    ('health_expenses', (select count(*)::int from public.health_expenses e where e.patient_id = me)),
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
    'health_expenses', coalesce((select jsonb_agg(to_jsonb(e) - 'patient_id' - 'id' order by e.spent_on) from public.health_expenses e where e.patient_id = me), '[]'::jsonb),
    'health_budget', (select to_jsonb(b) - 'owner_id' from public.health_budget b where b.owner_id = me),
    'history', coalesce((select jsonb_agg(jsonb_build_object('at', a.at, 'action', a.action, 'by', a.actor_role, 'by_me', a.actor = me) order by a.at)
                from private.audit_log a where a.subject = me), '[]'::jsonb)
  );
end;
$$;

