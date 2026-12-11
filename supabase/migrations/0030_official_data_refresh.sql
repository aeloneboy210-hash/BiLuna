-- Official data, part 2 (11 Dec): full recall details, and the owner's "Update from DGDA" buttons.
-- BiLuna's server fetches the public pages and hands the rows to these functions; only the owner's account can call
-- them. A new copy never wipes the old one by mistake: the register keeps its old rows unless most of it came back,
-- and the alerts list is replaced only by a non-empty list.

alter table public.drug_alerts
  add column source_id integer,
  add column manufacturer text,
  add column batches text,
  add column country text,
  add column reason text,
  add column action text,
  add column url text;
create unique index drug_alerts_source_idx on public.drug_alerts (source, source_id);

alter table public.dgda_drugs add column seen_at timestamptz not null default now();

create or replace function private.clean_text(t text, max_len integer)
  returns text language sql immutable set search_path = ''
as $$
  select nullif(left(btrim(regexp_replace(coalesce(t, ''), '\s+', ' ', 'g')), max_len), '');
$$;

-- One page of the register: [{id, dar, trade, generic, form, company, flag}]. Returns rows saved.
create or replace function public.admin_save_register_page(p_rows jsonb, p_started timestamptz)
  returns integer language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 2000 then
    raise exception 'bad_rows' using errcode = 'P0001';
  end if;
  insert into public.dgda_drugs (concept_id, dar_number, trade_name, generic, form, company, flag, name_key, seen_at)
  select private.clean_text(r->>'id', 120), private.clean_text(r->>'dar', 40), private.clean_text(r->>'trade', 120),
         private.clean_text(r->>'generic', 400), private.clean_text(r->>'form', 80), private.clean_text(r->>'company', 160),
         private.clean_text(r->>'flag', 40), public.dgda_key(r->>'trade'), p_started
  from jsonb_array_elements(p_rows) r
  where private.clean_text(r->>'id', 120) is not null and private.clean_text(r->>'trade', 120) is not null
  on conflict (concept_id) do update
    set dar_number = excluded.dar_number, trade_name = excluded.trade_name, generic = excluded.generic, form = excluded.form,
        company = excluded.company, flag = excluded.flag, name_key = excluded.name_key, seen_at = excluded.seen_at;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Finish a register copy: drop products no longer listed, but only when the new copy is nearly complete.
create or replace function public.admin_finish_register(p_started timestamptz, p_expected integer, p_source_updated text)
  returns integer language plpgsql security definer set search_path = ''
as $$
declare seen integer; total integer;
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  select count(*) into seen from public.dgda_drugs where seen_at >= p_started;
  if p_expected is null or p_expected < 1000 or seen < p_expected * 0.98 then
    raise exception 'incomplete' using errcode = 'P0001';
  end if;
  delete from public.dgda_drugs where seen_at < p_started;
  select count(*) into total from public.dgda_drugs;
  insert into public.reference_copies (name, source_url, source_updated, copied_at, rows)
  values ('dgda_register', 'https://tr.ocl.dghs.gov.bd/orgs/MoHFW/sources/DGDA-Drugs/', private.clean_text(p_source_updated, 40), now(), total)
  on conflict (name) do update set source_updated = excluded.source_updated, copied_at = excluded.copied_at, rows = excluded.rows;
  return total;
end;
$$;

-- Replace the alerts list with a fresh copy (never with an empty one).
create or replace function public.admin_save_alerts(p_rows jsonb)
  returns integer language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  if not private.i_am_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'bad_rows' using errcode = 'P0001';
  end if;
  delete from public.drug_alerts;
  insert into public.drug_alerts (source_id, product, generic, manufacturer, batches, country, source, risk_class, alert_type,
                                  issued_on, status, reason, action, url, name_key, generic_key)
  select (r->>'sourceId')::integer, private.clean_text(r->>'product', 200), private.clean_text(r->>'generic', 300),
         private.clean_text(r->>'manufacturer', 200), private.clean_text(r->>'batches', 300), private.clean_text(r->>'country', 80),
         coalesce(private.clean_text(r->>'source', 40), 'DGDA'), private.clean_text(r->>'riskClass', 20),
         coalesce(private.clean_text(r->>'alertType', 40), 'Recall'),
         case when r->>'issuedOn' ~ '^\d{4}-\d{2}-\d{2}$' then (r->>'issuedOn')::date end,
         private.clean_text(r->>'status', 40), private.clean_text(r->>'reason', 500), private.clean_text(r->>'action', 1000),
         case when r->>'url' ~ '^https://mpcas\.dgdagov\.info/' then left(r->>'url', 300) end,
         coalesce(private.clean_text(r->>'nameKey', 120), public.dgda_key(r->>'product')),
         public.dgda_key(r->>'generic')
  from jsonb_array_elements(p_rows) r
  where private.clean_text(r->>'product', 200) is not null;
  get diagnostics n = row_count;
  insert into public.reference_copies (name, source_url, source_updated, copied_at, rows)
  values ('dgda_alerts', 'https://mpcas.dgdagov.info/alerts/list', null, now(), n)
  on conflict (name) do update set copied_at = excluded.copied_at, rows = excluded.rows;
  return n;
end;
$$;

revoke all on function private.clean_text(text, integer) from public, anon, authenticated;
revoke all on function public.admin_save_register_page(jsonb, timestamptz), public.admin_finish_register(timestamptz, integer, text),
  public.admin_save_alerts(jsonb) from public, anon;
grant execute on function public.admin_save_register_page(jsonb, timestamptz), public.admin_finish_register(timestamptz, integer, text),
  public.admin_save_alerts(jsonb) to authenticated;
