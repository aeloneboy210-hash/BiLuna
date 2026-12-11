-- BiLuna Medicine: a person's own medicine list and the doses they record.
-- Own rows only (patient side: patients, and doctors using BiLuna for their own health). Nobody else can read them,
-- not doctors, not hospital admins, not the owner through the app. The database fills in whose row it is.
-- Doses are what the person reports; BiLuna never confirms a dose was taken.

create table public.medicines (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  ingredient text not null default '' check (char_length(ingredient) <= 80),
  strength text not null default '' check (char_length(strength) <= 40),
  -- The doctor's instruction, copied exactly as written. BiLuna never rewrites it.
  instructions text not null default '' check (char_length(instructions) <= 300),
  -- Dose times of day, 'HH:MM', at most 6.
  times text[] not null default '{}' check (
    cardinality(times) <= 6 and array_to_string(times, ',') ~ '^(([01][0-9]|2[0-3]):[0-5][0-9](,|$))*$'
  ),
  units_per_dose numeric(5, 2) not null default 1 check (units_per_dose > 0 and units_per_dose <= 50),
  -- How many units the person said they had, and when they said it. Remaining supply is an estimate from this.
  quantity numeric(7, 2) check (quantity is null or (quantity >= 0 and quantity <= 10000)),
  quantity_at timestamptz,
  prescribed_by text not null default '' check (char_length(prescribed_by) <= 80),
  started_on date not null default (now() at time zone 'Asia/Dhaka')::date,
  stopped_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index medicines_patient_idx on public.medicines (patient_id, created_at);

create table public.dose_logs (
  id bigint generated always as identity primary key,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  medicine_id uuid not null references public.medicines (id) on delete cascade,
  day date not null,
  slot text not null check (slot ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  status text not null check (status in ('taken', 'missed', 'skipped', 'later')),
  updated_at timestamptz not null default now(),
  unique (medicine_id, day, slot)
);
create index dose_logs_patient_idx on public.dose_logs (patient_id, day desc);

alter table public.medicines enable row level security;
alter table public.dose_logs enable row level security;
revoke all on public.medicines from anon, authenticated;
revoke all on public.dose_logs from anon, authenticated;
grant select, delete on public.medicines to authenticated;
grant insert (name, ingredient, strength, instructions, times, units_per_dose, quantity, prescribed_by, started_on, stopped_on)
  on public.medicines to authenticated;
grant update (name, ingredient, strength, instructions, times, units_per_dose, quantity, prescribed_by, started_on, stopped_on)
  on public.medicines to authenticated;
grant select, delete on public.dose_logs to authenticated;
grant insert (medicine_id, day, slot, status) on public.dose_logs to authenticated;
grant update (status) on public.dose_logs to authenticated;

create policy "People manage their own medicines"
  on public.medicines for all to authenticated
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()))
  with check (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

create policy "People manage their own dose records"
  on public.dose_logs for all to authenticated
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()))
  with check (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

-- The database decides whose row it is, keeps times tidy, dates quantity changes, and limits the list to 30 medicines.
create or replace function private.fill_medicine()
  returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  n int;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  new.patient_id := me;
  new.name := btrim(new.name);
  new.ingredient := btrim(coalesce(new.ingredient, ''));
  new.strength := btrim(coalesce(new.strength, ''));
  new.instructions := btrim(coalesce(new.instructions, ''));
  new.prescribed_by := btrim(coalesce(new.prescribed_by, ''));
  new.times := coalesce((select array_agg(distinct t order by t) from unnest(new.times) t), '{}');
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_at := now();
    if new.quantity is not null then new.quantity_at := now(); end if;
    select count(*) into n from public.medicines where patient_id = me;
    if n >= 30 then raise exception 'medicine_limit' using errcode = 'P0001'; end if;
  else
    new.id := old.id;
    new.created_at := old.created_at;
    if new.quantity is distinct from old.quantity then
      new.quantity_at := case when new.quantity is null then null else now() end;
    else
      new.quantity_at := old.quantity_at;
    end if;
  end if;
  if new.stopped_on is not null and new.stopped_on < new.started_on then
    raise exception 'stopped_before_started' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function private.fill_medicine() from public, anon, authenticated;
create trigger medicines_fill before insert or update on public.medicines
  for each row execute function private.fill_medicine();

create or replace function private.fill_dose_log()
  returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.medicines m where m.id = new.medicine_id and m.patient_id = me) then
      raise exception 'not_allowed' using errcode = 'P0001';
    end if;
    new.patient_id := me;
    -- Doses can be recorded for the last 7 days and today, not the future.
    if new.day > today or new.day < today - 7 then raise exception 'bad_day' using errcode = 'P0001'; end if;
  else
    new.patient_id := old.patient_id;
    new.medicine_id := old.medicine_id;
    new.day := old.day;
    new.slot := old.slot;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.fill_dose_log() from public, anon, authenticated;
create trigger dose_logs_fill before insert or update on public.dose_logs
  for each row execute function private.fill_dose_log();

-- Record or change one dose (runs as the caller, so the rules above still apply).
create or replace function public.record_dose(mid uuid, d date, s text, st text)
  returns void language sql security invoker set search_path = ''
as $$
  insert into public.dose_logs (medicine_id, day, slot, status) values (mid, d, s, st)
  on conflict (medicine_id, day, slot) do update set status = excluded.status;
$$;
revoke all on function public.record_dose(uuid, date, text, text) from public, anon;
grant execute on function public.record_dose(uuid, date, text, text) to authenticated;
