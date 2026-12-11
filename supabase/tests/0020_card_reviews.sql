-- Access tests for 0020_card_reviews. Made-up accounts only. Ends with an error listing the results, so every
-- change is undone. Every line should say PASS.
do $$
declare
  admin uuid := (select user_id from private.admins limit 1);
  pat uuid := gen_random_uuid(); d1 uuid := gen_random_uuid(); waiting uuid := gen_random_uuid();
  ver text := (select value from private.app_settings where key = 'consent_version');
  c uuid; n int; t text; out text := '';
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (pat, 'p.k20@example.com', '{"full_name":"Test Patient"}'), (d1, 'd1.k20@example.com', '{"full_name":"Amina Test"}'),
    (waiting, 'w.k20@example.com', '{"full_name":"Waiting Test"}');
  foreach c in array array[pat, d1, waiting] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated; perform public.record_consent(ver); reset role;
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.apply_as_doctor('medicine', 'K-20001', 'Clinic', array['en']); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', waiting, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.apply_as_doctor('medicine', 'K-20002', 'Clinic', array['en']); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.review_doctor(d1, 'approved', null); reset role;

  -- An approved doctor checks two cards.
  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.card_reviews (card_id, card_version, verdict) values ('dengue', 'aaaa1111', 'ok');
  begin
    insert into public.card_reviews (card_id, card_version, verdict, note) values ('fever', 'bbbb2222', 'change', '  ');
    out := out || E'\nFAIL | "needs a change" without a note is refused';
  exception when others then out := out || E'\nPASS | "needs a change" without a note is refused'; end;
  insert into public.card_reviews (card_id, card_version, verdict, note) values ('fever', 'bbbb2222', 'change', '  Add when to see a doctor for children.  ');
  select note into t from public.card_reviews where card_id = 'fever';
  out := out || E'\n' || case when t = 'Add when to see a doctor for children.' then 'PASS' else 'FAIL ' || coalesce(t, 'none') end || ' | the note is saved, tidied';
  update public.card_reviews set verdict = 'ok', note = null where card_id = 'fever';
  select verdict into t from public.card_reviews where card_id = 'fever';
  out := out || E'\n' || case when t = 'ok' then 'PASS' else 'FAIL' end || ' | a doctor can change their own check';
  begin
    insert into public.card_reviews (card_id, card_version, verdict) values ('dengue', 'aaaa1111', 'ok');
    out := out || E'\nFAIL | one check per doctor per card version';
  exception when others then out := out || E'\nPASS | one check per doctor per card version'; end;
  begin
    insert into public.card_reviews (card_id, card_version, verdict, doctor_id) values ('asthma', 'cccc3333', 'ok', pat);
    out := out || E'\nFAIL | a doctor cannot check in someone else''s name';
  exception when others then out := out || E'\nPASS | a doctor cannot check in someone else''s name'; end;
  begin
    insert into public.card_reviews (card_id, card_version, verdict) values ('asthma', 'NOT-HEX!', 'ok');
    out := out || E'\nFAIL | a wrong card fingerprint is refused';
  exception when others then out := out || E'\nPASS | a wrong card fingerprint is refused'; end;
  begin
    perform public.admin_card_reviews();
    out := out || E'\nFAIL | a doctor cannot open the owner''s list';
  exception when others then out := out || E'\nPASS | a doctor cannot open the owner''s list'; end;
  reset role;

  -- A doctor still waiting for the owner's check cannot check cards; a patient cannot either.
  foreach c in array array[waiting, pat] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      insert into public.card_reviews (card_id, card_version, verdict) values ('cold', 'dddd4444', 'ok');
      out := out || E'\nFAIL | only checked doctors can check cards (' || case when c = pat then 'patient' else 'waiting doctor' end || ')';
    exception when others then out := out || E'\nPASS | only checked doctors can check cards (' || case when c = pat then 'patient' else 'waiting doctor' end || ')'; end;
    select count(*) into n from public.card_reviews;
    out := out || E'\n' || case when n = 0 then 'PASS' else 'FAIL ' || n end || ' | they cannot read doctors'' checks or notes directly';
    reset role;
  end loop;

  -- A patient sees which cards are checked at the current text, by whom; an edited card no longer counts.
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select string_agg(card_id || ':' || doctor_name, ',' order by card_id) into t
    from public.card_checks('{"dengue":"aaaa1111","fever":"bbbb2222","cold":"dddd4444"}'::jsonb);
  out := out || E'\n' || case when t = 'dengue:Amina Test,fever:Amina Test' then 'PASS' else 'FAIL ' || coalesce(t, 'none') end || ' | patient sees checked cards with the doctor''s name';
  select count(*) into n from public.card_checks('{"dengue":"eeee5555"}'::jsonb);
  out := out || E'\n' || case when n = 0 then 'PASS' else 'FAIL ' || n end || ' | after the card text changes, the old check no longer counts';
  reset role;

  -- The owner sees everything, notes included.
  perform set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.admin_card_reviews() where doctor_name = 'Amina Test';
  out := out || E'\n' || case when n = 2 then 'PASS' else 'FAIL ' || n end || ' | the owner sees every check';
  perform public.review_doctor(d1, 'rejected', 'Test reason');
  reset role;

  -- A rejected doctor's checks stop counting at once.
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.card_checks('{"dengue":"aaaa1111","fever":"bbbb2222"}'::jsonb);
  out := out || E'\n' || case when n = 0 then 'PASS' else 'FAIL ' || n end || ' | a rejected doctor''s checks stop counting';
  reset role;

  set local role anon;
  begin
    perform public.card_checks('{}'::jsonb);
    out := out || E'\nFAIL | signed-out visitors cannot ask';
  exception when others then out := out || E'\nPASS | signed-out visitors cannot ask'; end;
  reset role;
  raise exception 'RESULTS%', out;
end $$;
