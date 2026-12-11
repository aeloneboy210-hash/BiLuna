-- Continuous Knowledge Updates: checked doctors check BiLuna's guideline cards.
-- A check belongs to one version of a card's text (an 8-letter fingerprint the app works out from the text). When
-- a card is edited, its fingerprint changes and earlier checks stop counting until a doctor checks it again.
-- "Needs a change" requires a note, which the owner reads on the Doctor checks page.

create table public.card_reviews (
  id bigint generated always as identity primary key,
  card_id text not null check (card_id ~ '^[a-zA-Z]{2,30}$'),
  card_version text not null check (card_version ~ '^[0-9a-f]{8}$'),
  doctor_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  verdict text not null check (verdict in ('ok', 'change')),
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (card_id, card_version, doctor_id),
  check (verdict = 'ok' or char_length(btrim(coalesce(note, ''))) >= 3)
);
create index card_reviews_card_idx on public.card_reviews (card_id, card_version, verdict);

alter table public.card_reviews enable row level security;
revoke all on public.card_reviews from anon, authenticated;
grant select, insert (card_id, card_version, verdict, note), update (verdict, note) on public.card_reviews to authenticated;

create policy "Checked doctors read their own card checks"
  on public.card_reviews for select to authenticated
  using (doctor_id = (select auth.uid()) and (select private.i_am_approved_doctor()));

create policy "Checked doctors check cards"
  on public.card_reviews for insert to authenticated
  with check (doctor_id = (select auth.uid()) and (select public.my_role()) = 'doctor' and (select private.i_am_approved_doctor()));

create policy "Checked doctors change their own check"
  on public.card_reviews for update to authenticated
  using (doctor_id = (select auth.uid()) and (select private.i_am_approved_doctor()))
  with check (doctor_id = (select auth.uid()));

create or replace function private.touch_card_review()
  returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  new.note := nullif(btrim(coalesce(new.note, '')), '');
  return new;
end;
$$;
create trigger card_reviews_touch before insert or update on public.card_reviews
  for each row execute function private.touch_card_review();

-- For everyone signed in: which cards are checked at their CURRENT text, by which approved doctor, and when.
-- The app passes the current fingerprints ({"fever": "1a2b3c4d", ...}); only "looks right" checks count, and only
-- from doctors who are still approved. No notes and no other details leave this function.
create or replace function public.card_checks(p_versions jsonb)
  returns table (card_id text, doctor_name text, checked_at timestamptz)
  language sql stable security definer set search_path = ''
as $$
  select distinct on (r.card_id) r.card_id, p.display_name, r.updated_at
  from public.card_reviews r
  join public.profiles p on p.id = r.doctor_id
  where r.verdict = 'ok'
    and (select auth.uid()) is not null
    and r.card_version = p_versions ->> r.card_id
    and private.approved_doctor(r.doctor_id)
    and not p.is_demo
  order by r.card_id, r.updated_at desc;
$$;
revoke all on function public.card_checks(jsonb) from public, anon;
grant execute on function public.card_checks(jsonb) to authenticated;

-- For the owner only: every check, with notes, newest first.
create or replace function public.admin_card_reviews()
  returns table (card_id text, card_version text, doctor_name text, verdict text, note text, updated_at timestamptz)
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from private.admins a where a.user_id = (select auth.uid())) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  return query
    select r.card_id, r.card_version, p.display_name, r.verdict, r.note, r.updated_at
    from public.card_reviews r join public.profiles p on p.id = r.doctor_id
    order by r.updated_at desc
    limit 500;
end;
$$;
revoke all on function public.admin_card_reviews() from public, anon;
grant execute on function public.admin_card_reviews() to authenticated;
