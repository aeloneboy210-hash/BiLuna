-- Tests for 0024_medicine_prices. Made-up accounts only; the block always ends with an error listing the results,
-- so everything is undone. Every line should say PASS.
do $$
declare
  ids uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  ver text := (select value from private.app_settings where key = 'consent_version');
  today date := (now() at time zone 'Asia/Dhaka')::date;
  c uuid; i int := 0; n int; s text; rec record;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  foreach c in array ids loop
    i := i + 1;
    insert into auth.users (id, email) values (c, 'p' || i || '.t24@example.com');
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    -- People 1-3 bought Napa (written three ways); person 4 bought Zorvanex alone; person 1 also has a private note.
    if i <= 3 then
      insert into public.medicine_purchases (item, bought_on, quantity, price)
        values ((array['Napa 500 mg', 'napa  500mg', 'NAPA 500 MG'])[i], today, 10, 10 + i * 2);
    else
      insert into public.medicine_purchases (item, bought_on, quantity, price) values ('Zorvanex 40 mg', today, 10, 99);
    end if;
    if i = 1 then
      insert into public.medicine_purchases (item, bought_on, quantity, price) values ('medicine for my mother', today, 1, 50);
    end if;
    reset role;
  end loop;

  perform set_config('request.jwt.claims', json_build_object('sub', ids[4], 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.medicine_prices('napa');
  insert into r values ('a medicine 3 people bought shows (spellings merged)', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  select * into rec from public.medicine_prices('Napa 500');
  insert into r values ('typical, low and high per tablet; how many people',
    case when rec.item = 'napa 500mg' and rec.people = 3 and rec.typical = 1.4 and rec.low = 1.2 and rec.high = 1.6 then 'PASS'
         else 'FAIL ' || coalesce(rec.item, '') || ' ' || coalesce(rec.people, 0) || ' ' || coalesce(rec.typical, 0) end);
  select count(*) into n from public.medicine_prices('zorvanex');
  insert into r values ('a medicine only 1 person bought is not shown', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.medicine_prices('medicine for');
  insert into r values ('a private note typed by one person is never shown', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.medicine_prices('%');
  insert into r values ('a wildcard search finds nothing', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.medicine_purchases;
  insert into r values ('people still see only their own purchases', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  reset role;

  set local role anon;
  begin
    perform public.medicine_prices('napa');
    insert into r values ('signed-out visitors cannot ask', 'FAIL allowed');
  exception when others then insert into r values ('signed-out visitors cannot ask', 'PASS'); end;
  reset role;

  raise exception E'RESULTS\n%', (select string_agg(result || '  ' || step, E'\n') from r);
end;
$$;
