-- Official reference data (11 Dec): the DGDA drug register and DGDA's recall and safety alerts list.
-- Both are public government data. Everyone can read them (signed in or not); nobody can change them through the
-- API. They are copied in by the owner's account (the register from the national health terminology server, the
-- alerts from DGDA's public alerts list) and each copy records when it was taken.

-- A name made comparable: lower case, letters and digits only ("Amphon -B 50 MG" -> "amphonb50mg").
create or replace function public.dgda_key(t text)
  returns text language sql immutable set search_path = ''
as $$
  select regexp_replace(lower(coalesce(t, '')), '[^a-z0-9]+', '', 'g');
$$;

create table public.dgda_drugs (
  concept_id text primary key,
  dar_number text,
  trade_name text not null,
  generic text,
  form text,
  company text,
  flag text,
  name_key text not null
);
create index dgda_drugs_key_idx on public.dgda_drugs (name_key text_pattern_ops);
alter table public.dgda_drugs enable row level security;
revoke all on public.dgda_drugs from anon, authenticated;
grant select on public.dgda_drugs to anon, authenticated;
create policy "Public register, read only" on public.dgda_drugs for select to anon, authenticated using (true);

create table public.drug_alerts (
  id bigint generated always as identity primary key,
  product text not null,
  generic text,
  source text not null,
  risk_class text,
  alert_type text not null,
  issued_on date,
  status text,
  name_key text not null,
  generic_key text
);
alter table public.drug_alerts enable row level security;
revoke all on public.drug_alerts from anon, authenticated;
grant select on public.drug_alerts to anon, authenticated;
create policy "Public alerts, read only" on public.drug_alerts for select to anon, authenticated using (true);

-- When each copy was taken, and from where.
create table public.reference_copies (
  name text primary key check (name in ('dgda_register', 'dgda_alerts')),
  source_url text not null,
  source_updated text,
  copied_at timestamptz not null,
  rows integer not null
);
alter table public.reference_copies enable row level security;
revoke all on public.reference_copies from anon, authenticated;
grant select on public.reference_copies to anon, authenticated;
create policy "Public copy dates, read only" on public.reference_copies for select to anon, authenticated using (true);

-- Look a medicine name up in the register: exact name first, then names that start with it ("Napa" finds
-- "Napa", "Napa Extra", "Napa 500"). At most 20.
create or replace function public.dgda_lookup(q text)
  returns table (trade_name text, generic text, form text, company text, dar_number text, exact boolean)
  language sql stable security invoker set search_path = ''
as $$
  with k as (select public.dgda_key(q) as key)
  select d.trade_name, d.generic, d.form, d.company, d.dar_number, d.name_key = k.key
  from public.dgda_drugs d, k
  where char_length(k.key) >= 3 and d.name_key like k.key || '%'
  order by (d.name_key = k.key) desc, char_length(d.name_key), d.trade_name, d.generic
  limit 20;
$$;
grant execute on function public.dgda_key(text), public.dgda_lookup(text) to anon, authenticated;

-- The first copies (11 Dec) were taken once inside the database with the temporary "http" extension, which was
-- removed straight after. Later copies come through BiLuna's server and the owner's Update buttons (0030).
