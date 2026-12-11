-- Access tests for 0029-0031: the DGDA register copy and the alerts copy. Everything is undone at the end.
do $$
declare
  x uuid := gen_random_uuid();
  adm uuid := (select user_id from private.admins limit 1);
  ver text := (select value from private.app_settings where key = 'consent_version');
  n int; s text; e text; before_reg int; before_alerts int;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  insert into auth.users (id, email) values (x, 'x.t29@example.com');
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.record_consent(ver);
  reset role;
  select count(*) into before_reg from public.dgda_drugs;
  select count(*) into before_alerts from public.drug_alerts;

  -- Signed-out visitors read the public data but cannot change it.
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  select count(*) into n from public.dgda_lookup('Napa');
  insert into r values ('signed-out visitors can look up the register', case when n > 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.drug_alerts;
  insert into r values ('signed-out visitors can read the alerts', case when n > 0 then 'PASS' else 'FAIL ' || n end);
  begin
    insert into public.dgda_drugs (concept_id, trade_name, name_key) values ('fake', 'Fake', 'fake');
    insert into r values ('signed-out visitors cannot add to the register', 'FAIL');
  exception when others then insert into r values ('signed-out visitors cannot add to the register', 'PASS');
  end;
  begin
    delete from public.drug_alerts;
    get diagnostics n = row_count;
    insert into r values ('signed-out visitors cannot delete alerts', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  exception when others then insert into r values ('signed-out visitors cannot delete alerts', 'PASS');
  end;
  begin
    perform public.admin_save_alerts('[{"product":"Fake"}]');
    insert into r values ('signed-out visitors cannot save alerts', 'FAIL');
  exception when others then insert into r values ('signed-out visitors cannot save alerts', 'PASS');
  end;
  reset role;

  -- A signed-in account that is not the owner.
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    update public.dgda_drugs set trade_name = 'Changed' where name_key = 'napa';
    get diagnostics n = row_count;
    insert into r values ('signed-in people cannot change the register', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  exception when others then insert into r values ('signed-in people cannot change the register', 'PASS');
  end;
  begin
    perform public.admin_save_register_page('[{"id":"fake--x","trade":"Fake"}]', now());
    insert into r values ('only the owner can save register pages', 'FAIL');
  exception when others then insert into r values ('only the owner can save register pages', case when sqlerrm = 'not_admin' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.admin_save_alerts('[{"product":"Fake"}]');
    insert into r values ('only the owner can save alerts', 'FAIL');
  exception when others then insert into r values ('only the owner can save alerts', case when sqlerrm = 'not_admin' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  select count(*) into n from public.dgda_by_dar('DAR 116-0094-022');
  insert into r values ('a DAR number as printed is found', case when n >= 1 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.dgda_by_dar('12');
  insert into r values ('a too-short DAR number finds nothing', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(distinct q_index) into n from public.dgda_lookup_many(array['Napa', 'Seclo', 'Xyzzyq']);
  insert into r values ('many names at once', case when n = 2 then 'PASS' else 'FAIL ' || n end);
  reset role;

  -- The owner's saves, and the guards that keep the old copy.
  if adm is null then
    insert into r values ('owner account exists', 'FAIL no admin');
  else
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select public.admin_save_register_page('[{"id":"t29--testmed","dar":"999-9999-999","trade":"Testmed T29","generic":"X 1 mg","form":"Tablet"}]', now()) into n;
    insert into r values ('the owner saves a register page', case when n = 1 then 'PASS' else 'FAIL ' || n end);
    begin
      perform public.admin_finish_register(now() - interval '1 second', 39000, '2026-10-14');
      insert into r values ('an incomplete copy never deletes the old register', 'FAIL');
    exception when others then insert into r values ('an incomplete copy never deletes the old register', case when sqlerrm = 'incomplete' then 'PASS' else 'FAIL ' || sqlerrm end);
    end;
    begin
      perform public.admin_save_alerts('[]');
      insert into r values ('an empty alerts list never replaces the old one', 'FAIL');
    exception when others then insert into r values ('an empty alerts list never replaces the old one', case when sqlerrm = 'bad_rows' then 'PASS' else 'FAIL ' || sqlerrm end);
    end;
    select public.admin_save_alerts('[{"sourceId":25,"product":"Ciproquin 500","source":"DGDA","issuedOn":"2026-05-24","batches":"01G, 01E","url":"https://evil.example/x"}]') into n;
    select url into s from public.drug_alerts where source_id = 25;
    insert into r values ('the owner replaces the alerts; links only to DGDA', case when n = 1 and s is null then 'PASS' else 'FAIL ' || n || ' ' || coalesce(s, '') end);
    reset role;
  end if;

  select string_agg(step || ': ' || result, E'\n' order by result <> 'PASS' desc, step) into e from r;
  select count(*) filter (where result = 'PASS') || '/' || count(*) into s from r;
  raise exception 'RESULTS % %', s, E'\n' || e;
end;
$$;
