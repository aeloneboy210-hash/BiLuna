-- Access tests for 0028: sending a medicine list to a pharmacy. Made-up accounts only; the block always ends with an
-- error listing the results, so everything is undone. Every line should say PASS.
do $$
declare
  a uuid := gen_random_uuid();   -- patient
  o uuid := gen_random_uuid();   -- pharmacy owner 1
  o2 uuid := gen_random_uuid();  -- pharmacy owner 2
  x uuid := gen_random_uuid();   -- stranger
  adm uuid := (select user_id from private.admins limit 1);
  demo uuid := (select id from public.profiles where is_demo and role = 'patient' limit 1);
  ver text := (select value from private.app_settings where key = 'consent_version');
  ph1 uuid; ph2 uuid; rq uuid; rq2 uuid; cd text; i1 bigint; i2 bigint; c uuid; n int; s text; e text; b boolean; j jsonb;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  insert into auth.users (id, email) values
    (a, 'a.t28@example.com'), (o, 'o.t28@example.com'), (o2, 'o2.t28@example.com'), (x, 'x.t28@example.com');
  foreach c in array array[a, o, o2, x] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    reset role;
  end loop;

  -- Joining.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.apply_as_pharmacy(' Shifa  Pharmacy ', 'Dhanmondi', 'House 12, Road 7, Dhanmondi, Dhaka', 'dc 12345', '017-1111-2222');
  select m.status || ' ' || m.licence || ' ' || m.phone, m.id into s, ph1 from public.my_pharmacy() m;
  insert into r values ('a pharmacy joins and waits; details tidied', case when s = 'pending DC12345 01711112222' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  begin
    perform * from public.pharmacy_inbox();
    insert into r values ('a waiting pharmacy sees no requests', 'FAIL');
  exception when others then insert into r values ('a waiting pharmacy sees no requests', case when sqlerrm = 'not_pharmacy' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform count(*) from public.pharmacies;
    insert into r values ('the pharmacy table is closed to the browser', 'FAIL');
  exception when others then insert into r values ('the pharmacy table is closed to the browser', 'PASS');
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', o2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.apply_as_pharmacy('Copy Pharmacy', 'Mirpur', 'Mirpur 10, Dhaka', 'DC12345', null);
    insert into r values ('a licence in use is refused', 'FAIL');
  exception when others then insert into r values ('a licence in use is refused', case when sqlerrm = 'licence_taken' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.apply_as_pharmacy('Copy Pharmacy', 'Mirpur', 'Mirpur 10, Dhaka', 'DL-999', 'call me');
    insert into r values ('a bad phone number is refused', 'FAIL');
  exception when others then insert into r values ('a bad phone number is refused', case when sqlerrm = 'bad_phone' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  perform public.apply_as_pharmacy('Arogga Corner', 'Banani', 'Road 11, Banani, Dhaka', 'DL-999', null);
  select m.id into ph2 from public.my_pharmacy() m;
  reset role;

  -- Patients see only approved pharmacies.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.list_pharmacies() l where l.id in (ph1, ph2);
  insert into r values ('pharmacies waiting for the check are not listed', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  begin
    perform * from public.send_pharmacy_request(ph1, '[{"name":"Napa","amount":"10 tablets"}]', null);
    insert into r values ('nothing can be sent to an unchecked pharmacy', 'FAIL');
  exception when others then insert into r values ('nothing can be sent to an unchecked pharmacy', case when sqlerrm = 'no_pharmacy' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform * from public.admin_pharmacies();
    insert into r values ('others cannot list pharmacy applications', 'FAIL');
  exception when others then insert into r values ('others cannot list pharmacy applications', case when sqlerrm = 'not_admin' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.review_pharmacy(ph1, 'approved', null);
    insert into r values ('others cannot approve a pharmacy', 'FAIL');
  exception when others then insert into r values ('others cannot approve a pharmacy', case when sqlerrm = 'not_admin' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;

  if adm is null then
    insert into r values ('owner account exists for the approval test', 'FAIL no admin');
  else
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.admin_pharmacies() z where z.id in (ph1, ph2);
    insert into r values ('the owner sees the pharmacy applications', case when n = 2 then 'PASS' else 'FAIL ' || n end);
    perform public.review_pharmacy(ph1, 'approved', null);
    perform public.review_pharmacy(ph2, 'approved', null);
    reset role;
  end if;

  -- The patient sends a list.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select string_agg(l.name, ',' order by l.area) into s from public.list_pharmacies() l where l.id in (ph1, ph2);
  insert into r values ('approved pharmacies are listed by area', case when s = 'Arogga Corner,Shifa Pharmacy' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  select z.id, z.code into rq, cd from public.send_pharmacy_request(ph1,
    '[{"name":" Napa  500 mg ","amount":"10 tablets"},{"name":"Seclo 20 mg","amount":"14 capsules"}]', 'I will come after 6 pm') z;
  insert into r values ('a request is sent with a pickup code', case when cd ~ '^[A-Z2-9]{6}$' then 'PASS' else 'FAIL ' || coalesce(cd, 'none') end);
  select z.status, jsonb_array_length(z.items), z.items -> 0 ->> 'name' into s, n, e from public.my_pharmacy_requests() z where z.id = rq;
  insert into r values ('the patient sees the request, still unconfirmed', case when s = 'sent' and n = 2 and e = 'Napa 500 mg' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  begin
    perform * from public.send_pharmacy_request(ph1, '[]', null);
    insert into r values ('an empty list is refused', 'FAIL');
  exception when others then insert into r values ('an empty list is refused', case when sqlerrm = 'bad_items' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform count(*) from public.pharmacy_requests;
    insert into r values ('the request table is closed to the browser', 'FAIL');
  exception when others then insert into r values ('the request table is closed to the browser', 'PASS');
  end;
  reset role;

  -- A pharmacy cannot send to itself.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform * from public.send_pharmacy_request(ph1, '[{"name":"Napa","amount":"1"}]', null);
    insert into r values ('a pharmacy cannot send to itself', 'FAIL');
  exception when others then insert into r values ('a pharmacy cannot send to itself', case when sqlerrm = 'own_pharmacy' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  -- The pharmacy sees the request, with no patient details.
  select count(*), max(z.code) into n, s from public.pharmacy_inbox() z where z.id = rq;
  insert into r values ('the pharmacy sees the request and its code', case when n = 1 and s = cd then 'PASS' else 'FAIL ' || n end);
  select (z.items -> 0 ->> 'id')::bigint, (z.items -> 1 ->> 'id')::bigint into i1, i2 from public.pharmacy_inbox() z where z.id = rq;
  begin
    perform public.answer_pharmacy_request(rq, jsonb_build_array(jsonb_build_object('id', i1, 'answer', 'have', 'price', 12)));
    insert into r values ('every line must be answered', 'FAIL');
  exception when others then insert into r values ('every line must be answered', case when sqlerrm = 'not_all' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.answer_pharmacy_request(rq, jsonb_build_array(
      jsonb_build_object('id', i1, 'answer', 'have', 'price', 'cheap'), jsonb_build_object('id', i2, 'answer', 'no')));
    insert into r values ('a price must be a number', 'FAIL');
  exception when others then insert into r values ('a price must be a number', case when sqlerrm = 'bad_answers' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  perform public.answer_pharmacy_request(rq, jsonb_build_array(
    jsonb_build_object('id', i1, 'answer', 'have', 'price', 12.5), jsonb_build_object('id', i2, 'answer', 'no', 'price', 99)));
  select public.set_pharmacy_request_status(rq, 'collected') into b;
  insert into r values ('collected only after ready', case when not b then 'PASS' else 'FAIL' end);
  select public.set_pharmacy_request_status(rq, 'ready') into b;
  insert into r values ('the pharmacy marks it ready', case when b then 'PASS' else 'FAIL' end);
  reset role;

  -- Another pharmacy and a stranger see and change nothing.
  perform set_config('request.jwt.claims', json_build_object('sub', o2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.pharmacy_inbox() z where z.id = rq;
  insert into r values ('another pharmacy does not see it', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select public.set_pharmacy_request_status(rq, 'declined') into b;
  insert into r values ('another pharmacy cannot change it', case when not b then 'PASS' else 'FAIL' end);
  begin
    perform public.answer_pharmacy_request(rq, '[]');
    insert into r values ('another pharmacy cannot answer it', 'FAIL');
  exception when others then insert into r values ('another pharmacy cannot answer it', case when sqlerrm = 'not_allowed' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.my_pharmacy_requests();
  insert into r values ('a stranger sees no one else''s requests', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select public.cancel_pharmacy_request(rq) into b;
  insert into r values ('a stranger cannot cancel it', case when not b then 'PASS' else 'FAIL' end);
  begin
    perform * from public.pharmacy_inbox();
    insert into r values ('a stranger has no pharmacy inbox', 'FAIL');
  exception when others then insert into r values ('a stranger has no pharmacy inbox', case when sqlerrm = 'not_pharmacy' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;

  -- The patient sees the answers and can cancel.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select z.status, z.items -> 0 ->> 'price', z.items -> 1 ->> 'price' into s, e, cd from public.my_pharmacy_requests() z where z.id = rq;
  insert into r values ('the patient sees ready, the price, and no price for a missing item',
    case when s = 'ready' and e = '12.50' and cd is null then 'PASS' else 'FAIL ' || coalesce(s, '') || ' ' || coalesce(e, '') end);
  select z.id into rq2 from public.send_pharmacy_request(ph2, '[{"name":"Alatrol","amount":"10"}]', null) z;
  select public.cancel_pharmacy_request(rq2) into b;
  insert into r values ('the patient can cancel their request', case when b then 'PASS' else 'FAIL' end);
  reset role;

  -- A rejected pharmacy's open requests end, and it loses its inbox.
  if adm is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.review_pharmacy(ph1, 'rejected', 'Licence could not be confirmed');
    reset role;
    select status into s from public.pharmacy_requests where id = rq;
    insert into r values ('a rejected pharmacy''s open requests are declined', case when s = 'declined' then 'PASS' else 'FAIL ' || s end);
    perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform * from public.pharmacy_inbox();
      insert into r values ('a rejected pharmacy sees nothing', 'FAIL');
    exception when others then insert into r values ('a rejected pharmacy sees nothing', case when sqlerrm = 'not_pharmacy' then 'PASS' else 'FAIL ' || sqlerrm end);
    end;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.list_pharmacies() l where l.id = ph1;
    insert into r values ('a rejected pharmacy is no longer listed', case when n = 0 then 'PASS' else 'FAIL ' || n end);
    reset role;
  end if;

  -- Demo accounts and signed-out visitors.
  if demo is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', demo, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform * from public.send_pharmacy_request(ph2, '[{"name":"Napa","amount":"1"}]', null);
      insert into r values ('the shared demo account cannot send', 'FAIL');
    exception when others then insert into r values ('the shared demo account cannot send', case when sqlerrm = 'demo_account' then 'PASS' else 'FAIL ' || sqlerrm end);
    end;
    begin
      perform public.apply_as_pharmacy('Demo', 'Demo area', 'Demo address', 'DEMO1', null);
      insert into r values ('the shared demo account cannot join as a pharmacy', 'FAIL');
    exception when others then insert into r values ('the shared demo account cannot join as a pharmacy', case when sqlerrm = 'demo_account' then 'PASS' else 'FAIL ' || sqlerrm end);
    end;
    reset role;
  end if;
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin
    perform * from public.list_pharmacies();
    insert into r values ('signed-out visitors cannot list pharmacies', 'FAIL');
  exception when others then insert into r values ('signed-out visitors cannot list pharmacies', 'PASS');
  end;
  begin
    perform * from public.send_pharmacy_request(ph2, '[{"name":"Napa","amount":"1"}]', null);
    insert into r values ('signed-out visitors cannot send', 'FAIL');
  exception when others then insert into r values ('signed-out visitors cannot send', 'PASS');
  end;
  reset role;

  select string_agg(step || ': ' || result, E'\n' order by result <> 'PASS' desc, step) into e from r;
  select count(*) filter (where result = 'PASS') || '/' || count(*) into s from r;
  raise exception 'RESULTS % %', s, E'\n' || e;
end;
$$;
