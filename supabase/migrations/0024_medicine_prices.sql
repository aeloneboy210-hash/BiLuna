-- Medicine prices recorded by BiLuna users: typical price per tablet/unit for a medicine, worked out from
-- purchases people recorded (with a quantity) in the last year. Only groups with at least 3 different people are
-- shown, and only totals: never a single purchase, a pharmacy, a date or who recorded it. Not verified prices.

create or replace function private.price_key(item text)
  returns text language sql immutable set search_path = ''
as $$
  -- "Napa 500 mg", "napa  500mg" and "NAPA 500 MG" are the same medicine. (\y is a word edge in Postgres.)
  select regexp_replace(regexp_replace(lower(btrim(item)), '\s+', ' ', 'g'), '(\d)\s+(mg|mcg|g|ml|iu)\y', '\1\2', 'g');
$$;

create index medicine_purchases_price_key_idx on public.medicine_purchases (private.price_key(item))
  where quantity is not null and quantity > 0;

create or replace function public.medicine_prices(q text)
  returns table (item text, people int, purchases int, typical numeric, low numeric, high numeric)
  language plpgsql stable security definer set search_path = ''
as $$
declare
  wanted text := private.price_key(coalesce(q, ''));
  today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if (select auth.uid()) is null or not (select private.i_use_patient_side()) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if char_length(wanted) < 2 or char_length(wanted) > 80 then return; end if;
  return query
    select k.pkey,
           count(distinct p.patient_id)::int,
           count(*)::int,
           round((percentile_cont(0.5) within group (order by p.price / p.quantity))::numeric, 2),
           round(min(p.price / p.quantity), 2),
           round(max(p.price / p.quantity), 2)
    from public.medicine_purchases p
    cross join lateral (select private.price_key(p.item) as pkey) k
    where p.quantity is not null and p.quantity > 0 and p.price > 0
      and p.bought_on >= today - 365
      and k.pkey like replace(replace(replace(wanted, '\', '\\'), '%', '\%'), '_', '\_') || '%'
    group by k.pkey
    having count(distinct p.patient_id) >= 3
    order by count(distinct p.patient_id) desc, k.pkey
    limit 10;
end;
$$;
revoke all on function public.medicine_prices(text) from public, anon;
grant execute on function public.medicine_prices(text) to authenticated;
