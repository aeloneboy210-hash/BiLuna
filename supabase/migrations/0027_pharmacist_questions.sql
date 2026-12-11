-- Ask a pharmacist (11 Dec). A patient writes a medicine question, and may attach their own medicine list.
-- Pharmacists join with their Bangladesh Pharmacy Council registration number and wait for the owner's check;
-- until approved they see nothing. An approved pharmacist sees waiting questions (never the patient's name or any
-- other data), takes one by replying, and only that pharmacist and the patient can then read or add to it.
-- Pharmacists keep their own patient account. Demo accounts cannot join or ask. Every table is reachable only
-- through the functions below, which check who is calling.

-- ---------- Pharmacists ----------
create table public.pharmacist_details (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  reg_number text not null check (reg_number ~ '^[A-Z]{0,4}-?[0-9]{1,7}$'),
  workplace text not null check (char_length(btrim(workplace)) between 2 and 120),
  languages text[] not null check (cardinality(languages) between 1 and 2 and languages <@ array['en', 'bn']),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_reason text check (review_reason is null or char_length(review_reason) <= 300),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create unique index pharmacist_details_reg_idx on public.pharmacist_details (reg_number) where status <> 'rejected';
alter table public.pharmacist_details enable row level security;
revoke all on public.pharmacist_details from anon, authenticated;

create or replace function private.i_am_pharmacist()
  returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.pharmacist_details d
    where d.user_id = (select auth.uid()) and d.status = 'approved'
  ) and not private.i_am_demo();
$$;
revoke all on function private.i_am_pharmacist() from public, anon;
grant execute on function private.i_am_pharmacist() to authenticated;

create table private.pharmacist_decisions (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  admin_id uuid not null,
  decision text not null check (decision in ('approved', 'rejected')),
  reason text,
  reg_number text,
  decided_at timestamptz not null default now()
);
revoke all on private.pharmacist_decisions from public, anon, authenticated;

-- Join as a pharmacist (or send again after a rejection). Errors: demo_account, not_allowed, already_applied,
-- bad_reg, bad_workplace, bad_languages, reg_taken.
create or replace function public.apply_as_pharmacist(p_reg text, p_workplace text, p_languages text[])
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  reg text := upper(regexp_replace(btrim(coalesce(p_reg, '')), '\s+', '', 'g'));
  place text := regexp_replace(btrim(coalesce(p_workplace, '')), '\s+', ' ', 'g');
  current_status text;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if private.i_am_demo() then raise exception 'demo_account' using errcode = 'P0001'; end if;
  if (select public.my_role()) is distinct from 'patient' then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  select status into current_status from public.pharmacist_details where user_id = me;
  if current_status is not null and current_status <> 'rejected' then raise exception 'already_applied' using errcode = 'P0001'; end if;
  if reg !~ '^[A-Z]{0,4}-?[0-9]{1,7}$' then raise exception 'bad_reg' using errcode = 'P0001'; end if;
  if char_length(place) not between 2 and 120 then raise exception 'bad_workplace' using errcode = 'P0001'; end if;
  if p_languages is null or cardinality(p_languages) not between 1 and 2 or not (p_languages <@ array['en', 'bn']) then
    raise exception 'bad_languages' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.pharmacist_details d where d.reg_number = reg and d.status <> 'rejected' and d.user_id <> me) then
    raise exception 'reg_taken' using errcode = 'P0001';
  end if;
  insert into public.pharmacist_details (user_id, reg_number, workplace, languages, status, submitted_at, reviewed_at, review_reason)
  values (me, reg, place, p_languages, 'pending', now(), null, null)
  on conflict (user_id) do update
    set reg_number = excluded.reg_number, workplace = excluded.workplace, languages = excluded.languages,
        status = 'pending', submitted_at = now(), reviewed_at = null, review_reason = null;
end;
$$;

-- My own pharmacist application, if any.
create or replace function public.my_pharmacist_status()
  returns table (status text, review_reason text, reg_number text, workplace text)
  language sql stable security definer set search_path = ''
as $$
  select d.status, d.review_reason, d.reg_number, d.workplace
  from public.pharmacist_details d where d.user_id = (select auth.uid());
$$;

-- The owner's list and decision.
create or replace function public.admin_pharmacists()
  returns table (
    user_id uuid, name text, email text, reg_number text, workplace text, languages text[],
    status text, review_reason text, submitted_at timestamptz, reviewed_at timestamptz
  )
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  return query
    select d.user_id, p.display_name, u.email::text, d.reg_number, d.workplace, d.languages,
           d.status, d.review_reason, d.submitted_at, d.reviewed_at
    from public.pharmacist_details d
    join public.profiles p on p.id = d.user_id
    join auth.users u on u.id = d.user_id
    where not p.is_demo
    order by (d.status = 'pending') desc, d.submitted_at desc;
end;
$$;

create or replace function public.review_pharmacist(p_user uuid, p_decision text, p_reason text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  why text := nullif(btrim(coalesce(p_reason, '')), '');
  number text;
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  if p_user = me then raise exception 'not_yourself' using errcode = 'P0001'; end if;
  if p_decision not in ('approved', 'rejected') then raise exception 'bad_decision' using errcode = 'P0001'; end if;
  if p_decision = 'rejected' and why is null then raise exception 'reason_needed' using errcode = 'P0001'; end if;
  if why is not null and char_length(why) > 300 then raise exception 'bad_reason' using errcode = 'P0001'; end if;
  update public.pharmacist_details
    set status = p_decision, review_reason = why, reviewed_at = now()
    where user_id = p_user and not private.is_demo_account(p_user)
    returning reg_number into number;
  if number is null then raise exception 'no_such_pharmacist' using errcode = 'P0001'; end if;
  insert into private.pharmacist_decisions (user_id, admin_id, decision, reason, reg_number)
  values (p_user, me, p_decision, why, number);
  -- A rejected pharmacist's open questions go back to the waiting list for another pharmacist.
  if p_decision = 'rejected' then
    update public.pharmacist_questions set pharmacist_id = null, status = 'waiting', taken_at = null
      where pharmacist_id = p_user and status = 'open';
  end if;
end;
$$;

-- ---------- Questions ----------
create table public.pharmacist_questions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  pharmacist_id uuid references public.profiles (id) on delete set null,
  question text not null check (char_length(question) between 5 and 1000),
  medicines text[] check (medicines is null or cardinality(medicines) between 1 and 30),
  lang text not null check (lang in ('en', 'bn')),
  status text not null default 'waiting' check (status in ('waiting', 'open', 'closed')),
  created_at timestamptz not null default now(),
  taken_at timestamptz,
  closed_at timestamptz,
  last_at timestamptz not null default now()
);
create index pharmacist_questions_patient_idx on public.pharmacist_questions (patient_id, created_at desc);
create index pharmacist_questions_waiting_idx on public.pharmacist_questions (created_at) where status = 'waiting';
create index pharmacist_questions_pharmacist_idx on public.pharmacist_questions (pharmacist_id, last_at desc);
alter table public.pharmacist_questions enable row level security;
revoke all on public.pharmacist_questions from anon, authenticated;

create table public.pharmacist_messages (
  id bigint generated always as identity primary key,
  question_id uuid not null references public.pharmacist_questions (id) on delete cascade,
  from_pharmacist boolean not null,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index pharmacist_messages_question_idx on public.pharmacist_messages (question_id, id);
alter table public.pharmacist_messages enable row level security;
revoke all on public.pharmacist_messages from anon, authenticated;

create or replace function private.question_messages(q uuid)
  returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('fromPharmacist', m.from_pharmacist, 'body', m.body, 'at', m.created_at) order by m.id), '[]'::jsonb)
  from public.pharmacist_messages m where m.question_id = q;
$$;
revoke all on function private.question_messages(uuid) from public, anon, authenticated;

-- Ask. Returns the question's id. Errors: not_allowed, demo_account, bad_question, bad_list, bad_lang, limit (3 open),
-- daily_limit (10 a day).
create or replace function public.ask_pharmacist(p_question text, p_medicines text[], p_lang text)
  returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  q text := btrim(coalesce(p_question, ''));
  list text[];
  item text;
  new_id uuid;
begin
  if me is null or not (select private.i_use_patient_side()) then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  if private.i_am_demo() then raise exception 'demo_account' using errcode = 'P0001'; end if;
  if char_length(q) not between 5 and 1000 then raise exception 'bad_question' using errcode = 'P0001'; end if;
  if p_lang is null or p_lang not in ('en', 'bn') then raise exception 'bad_lang' using errcode = 'P0001'; end if;
  if p_medicines is not null and cardinality(p_medicines) > 0 then
    if cardinality(p_medicines) > 30 then raise exception 'bad_list' using errcode = 'P0001'; end if;
    foreach item in array p_medicines loop
      item := btrim(coalesce(item, ''));
      if char_length(item) not between 1 and 120 then raise exception 'bad_list' using errcode = 'P0001'; end if;
      list := array_append(list, item);
    end loop;
  end if;
  if (select count(*) from public.pharmacist_questions where patient_id = me and status <> 'closed') >= 3 then
    raise exception 'limit' using errcode = 'P0001';
  end if;
  if (select count(*) from public.pharmacist_questions where patient_id = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'daily_limit' using errcode = 'P0001';
  end if;
  insert into public.pharmacist_questions (patient_id, question, medicines, lang)
  values (me, q, list, p_lang) returning id into new_id;
  return new_id;
end;
$$;

-- The patient's own questions, newest first, with the replies and the name of the pharmacist who took each.
create or replace function public.my_pharmacist_questions()
  returns table (
    id uuid, question text, medicines text[], status text, pharmacist_name text,
    created_at timestamptz, last_at timestamptz, messages jsonb
  )
  language sql stable security definer set search_path = ''
as $$
  select q.id, q.question, q.medicines, q.status, p.display_name, q.created_at, q.last_at, private.question_messages(q.id)
  from public.pharmacist_questions q
  left join public.profiles p on p.id = q.pharmacist_id
  where q.patient_id = (select auth.uid())
  order by q.created_at desc
  limit 30;
$$;

-- The pharmacist desk: waiting questions (oldest first, never the pharmacist's own) and the ones this pharmacist took.
-- No patient name or id is returned.
create or replace function public.pharmacist_desk()
  returns table (
    id uuid, question text, medicines text[], lang text, status text, mine boolean,
    created_at timestamptz, last_at timestamptz, messages jsonb
  )
  language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if not private.i_am_pharmacist() then raise exception 'not_pharmacist' using errcode = 'P0001'; end if;
  return query
    (select q.id, q.question, q.medicines, q.lang, q.status, false, q.created_at, q.last_at, private.question_messages(q.id)
     from public.pharmacist_questions q
     where q.status = 'waiting' and q.patient_id <> me and not private.is_demo_account(q.patient_id)
     order by q.created_at
     limit 50)
    union all
    (select q.id, q.question, q.medicines, q.lang, q.status, true, q.created_at, q.last_at, private.question_messages(q.id)
     from public.pharmacist_questions q
     where q.pharmacist_id = me and (q.status = 'open' or q.closed_at > now() - interval '7 days')
     order by q.last_at desc
     limit 50);
end;
$$;

-- Reply. The patient can add to their own open question; an approved pharmacist takes a waiting question by
-- replying to it (first reply wins), then only they can reply. Errors: bad_body, not_allowed, closed, taken, limit.
create or replace function public.pharmacist_reply(p_question uuid, p_body text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  b text := btrim(coalesce(p_body, ''));
  row_q public.pharmacist_questions%rowtype;
  as_pharmacist boolean;
begin
  if me is null then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  if char_length(b) not between 1 and 1000 then raise exception 'bad_body' using errcode = 'P0001'; end if;
  select * into row_q from public.pharmacist_questions where id = p_question for update;
  if not found then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  if row_q.status = 'closed' then raise exception 'closed' using errcode = 'P0001'; end if;

  if row_q.patient_id = me then
    as_pharmacist := false;
  elsif private.i_am_pharmacist() and not private.is_demo_account(row_q.patient_id) then
    if row_q.status = 'waiting' then
      update public.pharmacist_questions set pharmacist_id = me, status = 'open', taken_at = now() where id = p_question;
    elsif row_q.pharmacist_id is distinct from me then
      raise exception 'taken' using errcode = 'P0001';
    end if;
    as_pharmacist := true;
  else
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  if (select count(*) from public.pharmacist_messages where question_id = p_question) >= 40 then
    raise exception 'limit' using errcode = 'P0001';
  end if;
  insert into public.pharmacist_messages (question_id, from_pharmacist, body) values (p_question, as_pharmacist, b);
  update public.pharmacist_questions set last_at = now() where id = p_question;
end;
$$;

-- Close: the patient, or the pharmacist who took it.
create or replace function public.close_pharmacist_question(p_question uuid)
  returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  update public.pharmacist_questions
    set status = 'closed', closed_at = now()
    where id = p_question and status <> 'closed'
      and (patient_id = me or (pharmacist_id = me and private.i_am_pharmacist()));
  return found;
end;
$$;

-- Delete: only the patient who asked (the replies go with it).
create or replace function public.delete_my_pharmacist_question(p_question uuid)
  returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.pharmacist_questions where id = p_question and patient_id = (select auth.uid());
  return found;
end;
$$;

revoke all on function
  public.apply_as_pharmacist(text, text, text[]), public.my_pharmacist_status(), public.admin_pharmacists(),
  public.review_pharmacist(uuid, text, text), public.ask_pharmacist(text, text[], text), public.my_pharmacist_questions(),
  public.pharmacist_desk(), public.pharmacist_reply(uuid, text), public.close_pharmacist_question(uuid),
  public.delete_my_pharmacist_question(uuid)
  from public, anon;
grant execute on function
  public.apply_as_pharmacist(text, text, text[]), public.my_pharmacist_status(), public.admin_pharmacists(),
  public.review_pharmacist(uuid, text, text), public.ask_pharmacist(text, text[], text), public.my_pharmacist_questions(),
  public.pharmacist_desk(), public.pharmacist_reply(uuid, text), public.close_pharmacist_question(uuid),
  public.delete_my_pharmacist_question(uuid)
  to authenticated;
