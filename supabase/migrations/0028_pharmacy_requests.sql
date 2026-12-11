-- Send a medicine list to a pharmacy (11 Dec). Pharmacies join with their DGDA drug licence number and wait for the
-- owner's check. A patient picks an approved pharmacy (listed by area, then name; never ranked) and sends medicine
-- names and amounts. The pharmacy sees only what was sent to it and a pickup code, never the patient's name, and
-- answers each line "have it" or "don't have it" with an optional price, then marks it ready and collected.
-- There is no payment and no delivery. Every table is reachable only through the functions below.

create table public.pharmacies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  area text not null check (char_length(area) between 2 and 60),
  address text not null check (char_length(address) between 5 and 200),
  licence text not null check (licence ~ '^[A-Z0-9][A-Z0-9/-]{2,29}$'),
  phone text check (phone is null or phone ~ '^\+?[0-9]{6,15}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_reason text check (review_reason is null or char_length(review_reason) <= 300),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create unique index pharmacies_licence_idx on public.pharmacies (licence) where status <> 'rejected';
alter table public.pharmacies enable row level security;
revoke all on public.pharmacies from anon, authenticated;

create table private.pharmacy_decisions (
  id bigint generated always as identity primary key,
  pharmacy_id uuid not null,
  admin_id uuid not null,
  decision text not null check (decision in ('approved', 'rejected')),
  reason text,
  licence text,
  decided_at timestamptz not null default now()
);
revoke all on private.pharmacy_decisions from public, anon, authenticated;

-- The caller's approved pharmacy, or null.
create or replace function private.my_approved_pharmacy()
  returns uuid language sql stable security definer set search_path = ''
as $$
  select ph.id from public.pharmacies ph
  where ph.owner_id = (select auth.uid()) and ph.status = 'approved' and not private.i_am_demo();
$$;
revoke all on function private.my_approved_pharmacy() from public, anon;
grant execute on function private.my_approved_pharmacy() to authenticated;

-- Join (or send again after a rejection). Errors: demo_account, not_allowed, already_applied, bad_name, bad_area,
-- bad_address, bad_licence, bad_phone, licence_taken.
create or replace function public.apply_as_pharmacy(p_name text, p_area text, p_address text, p_licence text, p_phone text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  n text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  ar text := regexp_replace(btrim(coalesce(p_area, '')), '\s+', ' ', 'g');
  ad text := regexp_replace(btrim(coalesce(p_address, '')), '\s+', ' ', 'g');
  lic text := upper(regexp_replace(btrim(coalesce(p_licence, '')), '\s+', '', 'g'));
  ph text := nullif(regexp_replace(coalesce(p_phone, ''), '[\s-]+', '', 'g'), '');
  current_status text;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if private.i_am_demo() then raise exception 'demo_account' using errcode = 'P0001'; end if;
  if (select public.my_role()) is distinct from 'patient' then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  select status into current_status from public.pharmacies where owner_id = me;
  if current_status is not null and current_status <> 'rejected' then raise exception 'already_applied' using errcode = 'P0001'; end if;
  if char_length(n) not between 2 and 80 then raise exception 'bad_name' using errcode = 'P0001'; end if;
  if char_length(ar) not between 2 and 60 then raise exception 'bad_area' using errcode = 'P0001'; end if;
  if char_length(ad) not between 5 and 200 then raise exception 'bad_address' using errcode = 'P0001'; end if;
  if lic !~ '^[A-Z0-9][A-Z0-9/-]{2,29}$' then raise exception 'bad_licence' using errcode = 'P0001'; end if;
  if ph is not null and ph !~ '^\+?[0-9]{6,15}$' then raise exception 'bad_phone' using errcode = 'P0001'; end if;
  if exists (select 1 from public.pharmacies x where x.licence = lic and x.status <> 'rejected' and x.owner_id <> me) then
    raise exception 'licence_taken' using errcode = 'P0001';
  end if;
  insert into public.pharmacies (owner_id, name, area, address, licence, phone, status, submitted_at, reviewed_at, review_reason)
  values (me, n, ar, ad, lic, ph, 'pending', now(), null, null)
  on conflict (owner_id) do update
    set name = excluded.name, area = excluded.area, address = excluded.address, licence = excluded.licence,
        phone = excluded.phone, status = 'pending', submitted_at = now(), reviewed_at = null, review_reason = null;
end;
$$;

-- My own pharmacy, if any.
create or replace function public.my_pharmacy()
  returns table (id uuid, name text, area text, address text, licence text, phone text, status text, review_reason text)
  language sql stable security definer set search_path = ''
as $$
  select ph.id, ph.name, ph.area, ph.address, ph.licence, ph.phone, ph.status, ph.review_reason
  from public.pharmacies ph where ph.owner_id = (select auth.uid());
$$;

create or replace function public.admin_pharmacies()
  returns table (
    id uuid, owner_name text, email text, name text, area text, address text, licence text, phone text,
    status text, review_reason text, submitted_at timestamptz, reviewed_at timestamptz
  )
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  return query
    select ph.id, p.display_name, u.email::text, ph.name, ph.area, ph.address, ph.licence, ph.phone,
           ph.status, ph.review_reason, ph.submitted_at, ph.reviewed_at
    from public.pharmacies ph
    join public.profiles p on p.id = ph.owner_id
    join auth.users u on u.id = ph.owner_id
    where not p.is_demo
    order by (ph.status = 'pending') desc, ph.submitted_at desc;
end;
$$;

create or replace function public.review_pharmacy(p_pharmacy uuid, p_decision text, p_reason text)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  why text := nullif(btrim(coalesce(p_reason, '')), '');
  lic text;
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  if exists (select 1 from public.pharmacies x where x.id = p_pharmacy and x.owner_id = me) then
    raise exception 'not_yourself' using errcode = 'P0001';
  end if;
  if p_decision not in ('approved', 'rejected') then raise exception 'bad_decision' using errcode = 'P0001'; end if;
  if p_decision = 'rejected' and why is null then raise exception 'reason_needed' using errcode = 'P0001'; end if;
  if why is not null and char_length(why) > 300 then raise exception 'bad_reason' using errcode = 'P0001'; end if;
  update public.pharmacies x
    set status = p_decision, review_reason = why, reviewed_at = now()
    where x.id = p_pharmacy and not private.is_demo_account(x.owner_id)
    returning x.licence into lic;
  if lic is null then raise exception 'no_such_pharmacy' using errcode = 'P0001'; end if;
  insert into private.pharmacy_decisions (pharmacy_id, admin_id, decision, reason, licence)
  values (p_pharmacy, me, p_decision, why, lic);
  -- A rejected pharmacy's open requests end, so patients know to go elsewhere.
  if p_decision = 'rejected' then
    update public.pharmacy_requests set status = 'declined', updated_at = now()
      where pharmacy_id = p_pharmacy and status in ('sent', 'answered', 'ready');
  end if;
end;
$$;

-- Approved pharmacies for patients to choose from: by area, then name. Never ranked.
create or replace function public.list_pharmacies()
  returns table (id uuid, name text, area text, address text, phone text)
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.i_use_patient_side()) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  return query
    select ph.id, ph.name, ph.area, ph.address, ph.phone
    from public.pharmacies ph
    where ph.status = 'approved' and not private.is_demo_account(ph.owner_id)
    order by lower(ph.area), lower(ph.name)
    limit 300;
end;
$$;

-- ---------- Requests ----------
create table public.pharmacy_requests (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  pharmacy_id uuid not null references public.pharmacies (id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9]{6}$'),
  note text check (note is null or char_length(note) between 1 and 300),
  status text not null default 'sent' check (status in ('sent', 'answered', 'ready', 'collected', 'cancelled', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index pharmacy_requests_patient_idx on public.pharmacy_requests (patient_id, created_at desc);
create index pharmacy_requests_pharmacy_idx on public.pharmacy_requests (pharmacy_id, created_at desc);
alter table public.pharmacy_requests enable row level security;
revoke all on public.pharmacy_requests from anon, authenticated;

create table public.pharmacy_request_items (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.pharmacy_requests (id) on delete cascade,
  position smallint not null,
  name text not null check (char_length(name) between 1 and 80),
  amount text not null check (char_length(amount) between 1 and 40),
  answer text check (answer is null or answer in ('have', 'no')),
  price numeric(10, 2) check (price is null or price between 0 and 100000)
);
create index pharmacy_request_items_request_idx on public.pharmacy_request_items (request_id, position);
alter table public.pharmacy_request_items enable row level security;
revoke all on public.pharmacy_request_items from anon, authenticated;

create or replace function private.request_items(req uuid)
  returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'amount', i.amount, 'answer', i.answer, 'price', i.price)
    order by i.position), '[]'::jsonb)
  from public.pharmacy_request_items i where i.request_id = req;
$$;
revoke all on function private.request_items(uuid) from public, anon, authenticated;

-- Send. p_items is a JSON array of {name, amount}, 1-20 lines. Returns the request id and pickup code.
-- Errors: not_allowed, demo_account, no_pharmacy, own_pharmacy, bad_items, bad_note, limit (5 open), daily_limit (10 a day).
create or replace function public.send_pharmacy_request(p_pharmacy uuid, p_items jsonb, p_note text)
  returns table (id uuid, code text)
  language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  nt text := nullif(btrim(coalesce(p_note, '')), '');
  own_id uuid;
  item jsonb;
  k int;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  nm text;
  am text;
  pos int := 0;
  new_id uuid;
  new_code text;
begin
  if me is null or not (select private.i_use_patient_side()) then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  if private.i_am_demo() then raise exception 'demo_account' using errcode = 'P0001'; end if;
  select ph.owner_id into own_id from public.pharmacies ph
    where ph.id = p_pharmacy and ph.status = 'approved' and not private.is_demo_account(ph.owner_id);
  if own_id is null then raise exception 'no_pharmacy' using errcode = 'P0001'; end if;
  if own_id = me then raise exception 'own_pharmacy' using errcode = 'P0001'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'bad_items' using errcode = 'P0001';
  end if;
  if nt is not null and char_length(nt) > 300 then raise exception 'bad_note' using errcode = 'P0001'; end if;
  if (select count(*) from public.pharmacy_requests r where r.patient_id = me and r.status in ('sent', 'answered', 'ready')) >= 5 then
    raise exception 'limit' using errcode = 'P0001';
  end if;
  if (select count(*) from public.pharmacy_requests r where r.patient_id = me and r.created_at > now() - interval '1 day') >= 10 then
    raise exception 'daily_limit' using errcode = 'P0001';
  end if;
  -- A 6-character pickup code without look-alike letters (no 0/O, 1/I/L).
  new_code := '';
  for k in 1..6 loop
    new_code := new_code || substr(alphabet, 1 + floor(random() * char_length(alphabet))::int, 1);
  end loop;
  insert into public.pharmacy_requests (patient_id, pharmacy_id, code, note)
  values (me, p_pharmacy, new_code, nt) returning pharmacy_requests.id into new_id;
  for item in select * from jsonb_array_elements(p_items) loop
    nm := regexp_replace(btrim(coalesce(item ->> 'name', '')), '\s+', ' ', 'g');
    am := regexp_replace(btrim(coalesce(item ->> 'amount', '')), '\s+', ' ', 'g');
    if char_length(nm) not between 1 and 80 or char_length(am) not between 1 and 40 then
      raise exception 'bad_items' using errcode = 'P0001';
    end if;
    pos := pos + 1;
    insert into public.pharmacy_request_items (request_id, position, name, amount) values (new_id, pos, nm, am);
  end loop;
  return query select new_id, new_code;
end;
$$;

-- The patient's own requests, newest first, with the pharmacy's details and answers.
create or replace function public.my_pharmacy_requests()
  returns table (
    id uuid, pharmacy_name text, pharmacy_area text, pharmacy_address text, pharmacy_phone text, code text, note text,
    status text, created_at timestamptz, updated_at timestamptz, items jsonb
  )
  language sql stable security definer set search_path = ''
as $$
  select r.id, ph.name, ph.area, ph.address, ph.phone, r.code, r.note, r.status, r.created_at, r.updated_at, private.request_items(r.id)
  from public.pharmacy_requests r
  join public.pharmacies ph on ph.id = r.pharmacy_id
  where r.patient_id = (select auth.uid())
  order by r.created_at desc
  limit 30;
$$;

-- The patient cancels their own open request.
create or replace function public.cancel_pharmacy_request(p_request uuid)
  returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update public.pharmacy_requests r set status = 'cancelled', updated_at = now()
    where r.id = p_request and r.patient_id = (select auth.uid()) and r.status in ('sent', 'answered', 'ready');
  return found;
end;
$$;

-- The pharmacy's inbox: requests sent to it (open ones first). Only the pickup code, never who sent it.
create or replace function public.pharmacy_inbox()
  returns table (id uuid, code text, note text, status text, created_at timestamptz, updated_at timestamptz, items jsonb)
  language plpgsql stable security definer set search_path = ''
as $$
declare
  mine uuid := private.my_approved_pharmacy();
begin
  if mine is null then raise exception 'not_pharmacy' using errcode = 'P0001'; end if;
  return query
    select r.id, r.code, r.note, r.status, r.created_at, r.updated_at, private.request_items(r.id)
    from public.pharmacy_requests r
    where r.pharmacy_id = mine and (r.status in ('sent', 'answered', 'ready') or r.updated_at > now() - interval '7 days')
    order by (r.status in ('sent', 'answered', 'ready')) desc, r.created_at
    limit 200;
end;
$$;

-- The pharmacy answers every line: p_answers is a JSON array of {id, answer: "have"|"no", price: number|null}.
-- Errors: not_pharmacy, not_allowed, bad_answers, not_all.
create or replace function public.answer_pharmacy_request(p_request uuid, p_answers jsonb)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  mine uuid := private.my_approved_pharmacy();
  a jsonb;
  ans text;
  pr numeric;
begin
  if mine is null then raise exception 'not_pharmacy' using errcode = 'P0001'; end if;
  if not exists (
    select 1 from public.pharmacy_requests r where r.id = p_request and r.pharmacy_id = mine and r.status in ('sent', 'answered')
  ) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) > 20 then
    raise exception 'bad_answers' using errcode = 'P0001';
  end if;
  for a in select * from jsonb_array_elements(p_answers) loop
    ans := a ->> 'answer';
    if ans is null or ans not in ('have', 'no') then raise exception 'bad_answers' using errcode = 'P0001'; end if;
    if a -> 'price' is null or jsonb_typeof(a -> 'price') = 'null' or ans = 'no' then
      pr := null;
    elsif jsonb_typeof(a -> 'price') = 'number' and (a ->> 'price')::numeric between 0 and 100000 then
      pr := round((a ->> 'price')::numeric, 2);
    else
      raise exception 'bad_answers' using errcode = 'P0001';
    end if;
    update public.pharmacy_request_items i set answer = ans, price = pr
      where i.id = (a ->> 'id')::bigint and i.request_id = p_request;
    if not found then raise exception 'bad_answers' using errcode = 'P0001'; end if;
  end loop;
  if exists (select 1 from public.pharmacy_request_items i where i.request_id = p_request and i.answer is null) then
    raise exception 'not_all' using errcode = 'P0001';
  end if;
  update public.pharmacy_requests r set status = 'answered', updated_at = now() where r.id = p_request;
exception when invalid_text_representation or numeric_value_out_of_range then
  raise exception 'bad_answers' using errcode = 'P0001';
end;
$$;

-- The pharmacy moves a request on: answered -> ready -> collected, or declines an open one.
create or replace function public.set_pharmacy_request_status(p_request uuid, p_status text)
  returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  mine uuid := private.my_approved_pharmacy();
begin
  if mine is null then return false; end if;
  update public.pharmacy_requests r set status = p_status, updated_at = now()
    where r.id = p_request and r.pharmacy_id = mine
      and ((p_status = 'ready' and r.status = 'answered')
        or (p_status = 'collected' and r.status = 'ready')
        or (p_status = 'declined' and r.status in ('sent', 'answered', 'ready')));
  return found;
end;
$$;

revoke all on function
  public.apply_as_pharmacy(text, text, text, text, text), public.my_pharmacy(), public.admin_pharmacies(),
  public.review_pharmacy(uuid, text, text), public.list_pharmacies(), public.send_pharmacy_request(uuid, jsonb, text),
  public.my_pharmacy_requests(), public.cancel_pharmacy_request(uuid), public.pharmacy_inbox(),
  public.answer_pharmacy_request(uuid, jsonb), public.set_pharmacy_request_status(uuid, text)
  from public, anon;
grant execute on function
  public.apply_as_pharmacy(text, text, text, text, text), public.my_pharmacy(), public.admin_pharmacies(),
  public.review_pharmacy(uuid, text, text), public.list_pharmacies(), public.send_pharmacy_request(uuid, jsonb, text),
  public.my_pharmacy_requests(), public.cancel_pharmacy_request(uuid), public.pharmacy_inbox(),
  public.answer_pharmacy_request(uuid, jsonb), public.set_pharmacy_request_status(uuid, text)
  to authenticated;
