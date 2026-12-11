-- Access tests for 0023_medicine_purchases. Made-up accounts only; the block always ends with an error that lists
-- the results, so every change is undone. Every line should say PASS.
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  ver text := (select value from private.app_settings where key = 'consent_version');
  today date := (now() at time zone 'Asia/Dhaka')::date;
  ma uuid; mb uuid; pa uuid; c uuid; n int; s text;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  insert into auth.users (id, email) values (a, 'a.t23@example.com'), (b, 'b.t23@example.com');
  foreach c in array array[a, b] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    insert into public.medicines (name) values ('Napa');
    reset role;
  end loop;
  select id into ma from public.medicines where patient_id = a;
  select id into mb from public.medicines where patient_id = b;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.medicine_purchases (medicine_id, item, bought_on, quantity, price, pharmacy)
      values (ma, ' Napa ', today, 10, 12.5, ' Lazz Pharma ') returning id into pa;
    select item || '|' || pharmacy into s from public.medicine_purchases where id = pa;
    insert into r values ('A records a purchase; text trimmed', case when s = 'Napa|Lazz Pharma' then 'PASS' else 'FAIL ' || s end);
  exception when others then insert into r values ('A records a purchase', 'FAIL ' || sqlerrm); end;
  begin
    insert into public.medicine_purchases (medicine_id, item, bought_on, price) values (mb, 'Napa', today, 5);
    insert into r values ('A cannot file a purchase under B''s medicine', 'FAIL accepted');
  exception when others then insert into r values ('A cannot file a purchase under B''s medicine', 'PASS'); end;
  begin
    insert into public.medicine_purchases (item, bought_on, price) values ('X', today + 1, 5);
    insert into r values ('a future date is refused', 'FAIL accepted');
  exception when others then insert into r values ('a future date is refused', 'PASS'); end;
  begin
    insert into public.medicine_purchases (item, bought_on, price) values ('X', today, -1);
    insert into r values ('a negative price is refused', 'FAIL accepted');
  exception when others then insert into r values ('a negative price is refused', 'PASS'); end;
  begin
    update public.medicine_purchases set price = 1 where id = pa;
    insert into r values ('purchases cannot be edited (delete and add again)', 'FAIL accepted');
  exception when others then insert into r values ('purchases cannot be edited (delete and add again)', 'PASS'); end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.medicine_purchases;
  insert into r values ('B sees none of A''s purchases', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  delete from public.medicine_purchases where id = pa;
  reset role;
  select count(*) into n from public.medicine_purchases where id = pa;
  insert into r values ('B could not delete A''s purchase', case when n = 1 then 'PASS' else 'FAIL' end);

  set local role anon;
  begin
    select count(*) into n from public.medicine_purchases;
    insert into r values ('signed-out visitors cannot read purchases', 'FAIL read ' || n);
  exception when others then insert into r values ('signed-out visitors cannot read purchases', 'PASS'); end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.medicines where id = ma;
  reset role;
  select count(*) into n from public.medicine_purchases where id = pa and medicine_id is null;
  insert into r values ('deleting the medicine keeps the purchase for the totals', case when n = 1 then 'PASS' else 'FAIL' end);

  raise exception E'RESULTS\n%', (select string_agg(result || '  ' || step, E'\n') from r);
end;
$$;
