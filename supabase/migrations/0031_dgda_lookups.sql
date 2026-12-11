-- Look-ups in the DGDA register copy (11 Dec): many names at once (a patient's whole list), and a DAR number.
-- Public data, read with the caller's own rights (the tables allow everyone to read and nobody to write).

-- For each name: exact matches first, then names that start with it; at most 15 per name, 30 names.
create or replace function public.dgda_lookup_many(qs text[])
  returns table (q_index integer, trade_name text, generic text, form text, company text, dar_number text, exact boolean)
  language sql stable security invoker set search_path = ''
as $$
  select q.i::integer, m.trade_name, m.generic, m.form, m.company, m.dar_number, m.exact
  from unnest(qs[1:30]) with ordinality as q(name, i)
  cross join lateral (
    select d.trade_name, d.generic, d.form, d.company, d.dar_number, d.name_key = public.dgda_key(q.name) as exact
    from public.dgda_drugs d
    where char_length(public.dgda_key(q.name)) >= 3 and d.name_key like public.dgda_key(q.name) || '%'
    order by (d.name_key = public.dgda_key(q.name)) desc, char_length(d.name_key), d.trade_name, d.generic
    limit 15
  ) m;
$$;

-- A DAR number as printed on a pack ("DAR 006-0137-022", "006 0137 022"): products registered under it.
create or replace function public.dgda_by_dar(dar text)
  returns table (trade_name text, generic text, form text, company text, dar_number text)
  language sql stable security invoker set search_path = ''
as $$
  select d.trade_name, d.generic, d.form, d.company, d.dar_number
  from public.dgda_drugs d
  where char_length(regexp_replace(coalesce(dar, ''), '[^0-9]', '', 'g')) between 6 and 14
    and regexp_replace(d.dar_number, '[^0-9]', '', 'g') = regexp_replace(dar, '[^0-9]', '', 'g')
  order by d.trade_name, d.generic
  limit 20;
$$;

create index if not exists dgda_drugs_dar_digits_idx on public.dgda_drugs ((regexp_replace(dar_number, '[^0-9]', '', 'g')));
grant execute on function public.dgda_lookup_many(text[]), public.dgda_by_dar(text) to anon, authenticated;
