-- Access tests for 0032: pharmacy stock lists. Made-up accounts; everything is undone at the end.
do $$
declare
  a uuid := gen_random_uuid();  -- patient
  o uuid := gen_random_uuid();  -- pharmacy owner
  o2 uuid := gen_random_uuid(); -- another pharmacy
  adm uuid := (select user_id from private.admins limit 1);
  demo uuid := (select id from public.profiles where is_demo and role = 'patient' limit 1);
  ver text := (select value from private.app_settings where key = 'consent_version');
  ph uuid; ph2 uuid; item bigint; c uuid; n int; s text; e text; b boolean;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  insert into auth.users (id, email) values (a, 'a.t32@example.com'), (o, 'o.t32@example.com'), (o2, 'o2.t32@example.com');
  foreach c in array array[a, o, o2] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    reset role;
  end loop;

  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.apply_as_pharmacy('Stock Test Pharmacy', 'Dhanmondi', 'Road 7, Dhanmondi', 'DC-T32-1', null);
  select m.id into ph from public.my_pharmacy() m;
  begin
    perform public.save_stock_item(null, 'Napa 500 mg', 'strip of 10', 12, true);
    insert into r values ('a pharmacy waiting for the check cannot list stock', 'FAIL');
  exception when others then insert into r values ('a pharmacy waiting for the check cannot list stock', case when sqlerrm = 'not_pharmacy' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', o2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.apply_as_pharmacy('Other Test Pharmacy', 'Banani', 'Road 11, Banani', 'DC-T32-2', null);
  select m.id into ph2 from public.my_pharmacy() m;
  reset role;

  if adm is null then
    insert into r values ('owner account exists', 'FAIL no admin');
  else
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.review_pharmacy(ph, 'approved', null);
    perform public.review_pharmacy(ph2, 'approved', null);
    reset role;
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.save_stock_item(null, '  Napa   500 mg ', 'strip of 10', 12.5, true);
  perform public.save_stock_item(null, 'Seclo 20 mg', null, null, false);
  select count(*) into n from public.my_stock();
  insert into r values ('an approved pharmacy lists its stock', case when n = 2 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.save_stock_item(null, 'Napa 500 mg', 'strip of 10', 13, true);
    insert into r values ('the same medicine and pack cannot be listed twice', 'FAIL');
  exception when others then insert into r values ('the same medicine and pack cannot be listed twice', case when sqlerrm = 'exists' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.save_stock_item(null, 'Napa', null, -5, true);
    insert into r values ('a negative price is refused', 'FAIL');
  exception when others then insert into r values ('a negative price is refused', case when sqlerrm = 'bad_price' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  select s2.id into item from public.my_stock() s2 where s2.name = 'Seclo 20 mg';
  perform public.save_stock_item(item, 'Seclo 20 mg', 'strip of 14', 70, true);
  select s2.unit || ' ' || s2.price || ' ' || s2.in_stock into s from public.my_stock() s2 where s2.id = item;
  insert into r values ('the pharmacy changes its own item', case when s = 'strip of 14 70.00 true' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  begin
    perform count(*) from public.pharmacy_stock;
    insert into r values ('the stock table is closed to the browser', 'FAIL');
  exception when others then insert into r values ('the stock table is closed to the browser', 'PASS');
  end;
  reset role;

  -- Another pharmacy cannot touch it.
  perform set_config('request.jwt.claims', json_build_object('sub', o2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.my_stock();
  insert into r values ('another pharmacy sees only its own list', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.save_stock_item(item, 'Hacked', null, 1, true);
    insert into r values ('another pharmacy cannot change it', 'FAIL');
  exception when others then insert into r values ('another pharmacy cannot change it', case when sqlerrm = 'not_pharmacy' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  select public.delete_stock_item(item) into b;
  insert into r values ('another pharmacy cannot delete it', case when not b then 'PASS' else 'FAIL' end);
  reset role;

  -- Patients search.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*), max(z.pharmacy_name) into n, s from public.search_stock('napa') z where z.pharmacy_id = ph;
  insert into r values ('a patient finds the medicine and the pharmacy', case when n = 1 and s = 'Stock Test Pharmacy' then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.search_stock('na') z;
  insert into r values ('too-short searches find nothing', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.save_stock_item(null, 'Fake', null, 1, true);
    insert into r values ('a patient cannot list stock', 'FAIL');
  exception when others then insert into r values ('a patient cannot list stock', case when sqlerrm = 'not_pharmacy' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;

  -- A rejected pharmacy disappears from search.
  if adm is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.review_pharmacy(ph, 'rejected', 'Licence not found');
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.search_stock('napa') z where z.pharmacy_id = ph;
    insert into r values ('a rejected pharmacy is not shown in search', case when n = 0 then 'PASS' else 'FAIL ' || n end);
    reset role;
  end if;

  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin
    perform * from public.search_stock('napa');
    insert into r values ('signed-out visitors cannot search', 'FAIL');
  exception when others then insert into r values ('signed-out visitors cannot search', 'PASS');
  end;
  reset role;

  select string_agg(step || ': ' || result, E'\n' order by result <> 'PASS' desc, step) into e from r;
  select count(*) filter (where result = 'PASS') || '/' || count(*) into s from r;
  raise exception 'RESULTS % %', s, E'\n' || e;
end;
$$;
