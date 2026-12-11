-- Stock and prices at BiLuna pharmacies (11 Dec). An approved pharmacy keeps its own list of medicines it has, with
-- its price if it wants. Signed-in patients search it by name. This is the pharmacy's own information, not official
-- data, and the screens say so. Only the pharmacy's owner can change its list; the table is reachable only through
-- the functions below.

create table public.pharmacy_stock (
  id bigint generated always as identity primary key,
  pharmacy_id uuid not null references public.pharmacies (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  name_key text not null,
  unit text check (unit is null or char_length(unit) between 1 and 40),
  price numeric(10, 2) check (price is null or price between 0 and 100000),
  in_stock boolean not null default true,
  updated_at timestamptz not null default now()
);
create unique index pharmacy_stock_name_idx on public.pharmacy_stock (pharmacy_id, name_key, coalesce(unit, ''));
create index pharmacy_stock_key_idx on public.pharmacy_stock (name_key text_pattern_ops);
alter table public.pharmacy_stock enable row level security;
revoke all on public.pharmacy_stock from anon, authenticated;

-- The owner's list.
create or replace function public.my_stock()
  returns table (id bigint, name text, unit text, price numeric, in_stock boolean, updated_at timestamptz)
  language plpgsql stable security definer set search_path = ''
as $$
declare mine uuid := private.my_approved_pharmacy();
begin
  if mine is null then raise exception 'not_pharmacy' using errcode = 'P0001'; end if;
  return query
    select s.id, s.name, s.unit, s.price, s.in_stock, s.updated_at
    from public.pharmacy_stock s where s.pharmacy_id = mine
    order by lower(s.name), s.unit;
end;
$$;

-- Add a medicine (p_id null) or change one. Errors: not_pharmacy, bad_name, bad_unit, bad_price, limit (500), exists.
create or replace function public.save_stock_item(p_id bigint, p_name text, p_unit text, p_price numeric, p_in_stock boolean)
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  mine uuid := private.my_approved_pharmacy();
  n text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  u text := nullif(regexp_replace(btrim(coalesce(p_unit, '')), '\s+', ' ', 'g'), '');
begin
  if mine is null then raise exception 'not_pharmacy' using errcode = 'P0001'; end if;
  if char_length(n) not between 2 and 80 then raise exception 'bad_name' using errcode = 'P0001'; end if;
  if u is not null and char_length(u) > 40 then raise exception 'bad_unit' using errcode = 'P0001'; end if;
  if p_price is not null and (p_price < 0 or p_price > 100000) then raise exception 'bad_price' using errcode = 'P0001'; end if;
  begin
    if p_id is null then
      if (select count(*) from public.pharmacy_stock s where s.pharmacy_id = mine) >= 500 then
        raise exception 'limit' using errcode = 'P0001';
      end if;
      insert into public.pharmacy_stock (pharmacy_id, name, name_key, unit, price, in_stock)
      values (mine, n, public.dgda_key(n), u, round(p_price, 2), coalesce(p_in_stock, true));
    else
      update public.pharmacy_stock s
        set name = n, name_key = public.dgda_key(n), unit = u, price = round(p_price, 2),
            in_stock = coalesce(p_in_stock, true), updated_at = now()
        where s.id = p_id and s.pharmacy_id = mine;
      if not found then raise exception 'not_pharmacy' using errcode = 'P0001'; end if;
    end if;
  exception when unique_violation then
    raise exception 'exists' using errcode = 'P0001';
  end;
end;
$$;

create or replace function public.delete_stock_item(p_id bigint)
  returns boolean language plpgsql security definer set search_path = ''
as $$
declare mine uuid := private.my_approved_pharmacy();
begin
  if mine is null then return false; end if;
  delete from public.pharmacy_stock s where s.id = p_id and s.pharmacy_id = mine;
  return found;
end;
$$;

-- Patients search approved pharmacies' lists by medicine name. Ordered by area, then pharmacy, never by "best".
create or replace function public.search_stock(q text)
  returns table (
    pharmacy_id uuid, pharmacy_name text, area text, address text, phone text,
    name text, unit text, price numeric, in_stock boolean, updated_at timestamptz
  )
  language plpgsql stable security definer set search_path = ''
as $$
declare k text := public.dgda_key(q);
begin
  if (select auth.uid()) is null or not (select private.i_use_patient_side()) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if char_length(k) < 3 then return; end if;
  return query
    select ph.id, ph.name, ph.area, ph.address, ph.phone, s.name, s.unit, s.price, s.in_stock, s.updated_at
    from public.pharmacy_stock s
    join public.pharmacies ph on ph.id = s.pharmacy_id
    where ph.status = 'approved' and not private.is_demo_account(ph.owner_id)
      and s.name_key like '%' || k || '%'
    order by s.in_stock desc, lower(ph.area), lower(ph.name), lower(s.name)
    limit 60;
end;
$$;

revoke all on function public.my_stock(), public.save_stock_item(bigint, text, text, numeric, boolean),
  public.delete_stock_item(bigint), public.search_stock(text) from public, anon;
grant execute on function public.my_stock(), public.save_stock_item(bigint, text, text, numeric, boolean),
  public.delete_stock_item(bigint), public.search_stock(text) to authenticated;
