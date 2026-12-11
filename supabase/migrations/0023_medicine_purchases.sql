-- BiLuna Medicine cost tracking: what a person paid for medicines, as they recorded it.
-- Own rows only (patient side), like medicines and dose_logs. Prices are what the person typed, never verified.

create table public.medicine_purchases (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  -- The medicine it was for, if it is in the list. Deleting the medicine keeps the purchase (for the totals).
  medicine_id uuid references public.medicines (id) on delete set null,
  item text not null check (char_length(item) between 1 and 80),
  bought_on date not null,
  quantity numeric(7, 2) check (quantity is null or (quantity > 0 and quantity <= 10000)),
  price numeric(10, 2) not null check (price >= 0 and price <= 1000000),
  pharmacy text not null default '' check (char_length(pharmacy) <= 80),
  created_at timestamptz not null default now()
);
create index medicine_purchases_patient_idx on public.medicine_purchases (patient_id, bought_on desc);

alter table public.medicine_purchases enable row level security;
revoke all on public.medicine_purchases from anon, authenticated;
grant select, delete on public.medicine_purchases to authenticated;
grant insert (medicine_id, item, bought_on, quantity, price, pharmacy) on public.medicine_purchases to authenticated;

create policy "People manage their own medicine purchases"
  on public.medicine_purchases for all to authenticated
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()))
  with check (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

-- The database decides whose row it is, checks the medicine is theirs, keeps dates sensible and caps the list.
create or replace function private.fill_medicine_purchase()
  returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  today date := (now() at time zone 'Asia/Dhaka')::date;
  n int;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  new.patient_id := me;
  new.item := btrim(new.item);
  new.pharmacy := btrim(coalesce(new.pharmacy, ''));
  new.created_at := now();
  if new.medicine_id is not null
     and not exists (select 1 from public.medicines m where m.id = new.medicine_id and m.patient_id = me) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if new.bought_on > today or new.bought_on < today - 730 then raise exception 'bad_day' using errcode = 'P0001'; end if;
  select count(*) into n from public.medicine_purchases where patient_id = me;
  if n >= 1000 then raise exception 'purchase_limit' using errcode = 'P0001'; end if;
  return new;
end;
$$;
revoke all on function private.fill_medicine_purchase() from public, anon, authenticated;
create trigger medicine_purchases_fill before insert on public.medicine_purchases
  for each row execute function private.fill_medicine_purchase();
