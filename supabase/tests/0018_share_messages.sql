-- Access tests for 0018_share_messages (doctor–patient conversation). Made-up accounts only. Ends with an error that
-- lists the results, so every change is undone. Every line should say PASS.
do $$
declare
  admin uuid := (select user_id from private.admins limit 1);
  pat uuid := gen_random_uuid(); other uuid := gen_random_uuid();
  d1 uuid := gen_random_uuid(); d2 uuid := gen_random_uuid(); waiting uuid := gen_random_uuid();
  ver text := (select value from private.app_settings where key = 'consent_version');
  s1 uuid; c uuid; n int; t text; out text := '';
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (pat, 'p.m18@example.com', '{"full_name":"Test Patient"}'), (other, 'o.m18@example.com', '{"full_name":"Other Patient"}'),
    (d1, 'd1.m18@example.com', '{"full_name":"Amina Test"}'), (d2, 'd2.m18@example.com', '{"full_name":"Babul Test"}'),
    (waiting, 'w.m18@example.com', '{"full_name":"Waiting Test"}');
  foreach c in array array[pat, other, d1, d2, waiting] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated; perform public.record_consent(ver); reset role;
  end loop;
  n := 18000;
  foreach c in array array[d1, d2, waiting] loop
    n := n + 1;
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.apply_as_doctor('medicine', 'M-' || n, 'Clinic', array['en']);
    reset role;
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.review_doctor(d1, 'approved', null); perform public.review_doctor(d2, 'approved', null); reset role;

  -- The patient shares a summary with Amina.
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.consult_summaries (patient_name, lang, content) values ('Test', 'en', '{"concern":"headache"}') returning id into s1;
  begin
    insert into public.share_messages (summary_id, doctor_id, body) values (s1, d1, 'Hello before sharing');
    out := out || E'\nFAIL | patient cannot write before sharing';
  exception when others then out := out || E'\nPASS | patient cannot write before sharing'; end;
  insert into public.summary_shares (summary_id, doctor_id) values (s1, d1);
  insert into public.share_messages (summary_id, doctor_id, body) values (s1, d1, '  Hello doctor  ');
  select sender || '|' || body || '|' || (patient_id = pat)::text into t from public.share_messages where summary_id = s1;
  out := out || E'\n' || case when t = 'patient|Hello doctor|true' then 'PASS' else 'FAIL ' || coalesce(t, 'none') end || ' | patient writes; the database fills in who and trims';
  begin
    insert into public.share_messages (summary_id, doctor_id, body) values (s1, d1, '   ');
    out := out || E'\nFAIL | empty message refused';
  exception when others then out := out || E'\nPASS | empty message refused'; end;
  begin
    insert into public.share_messages (summary_id, doctor_id, body) values (s1, d1, repeat('x', 1001));
    out := out || E'\nFAIL | message over 1000 letters refused';
  exception when others then out := out || E'\nPASS | message over 1000 letters refused'; end;
  begin
    insert into public.share_messages (summary_id, doctor_id, body) values (s1, d2, 'To the wrong doctor');
    out := out || E'\nFAIL | patient cannot write to a doctor it is not shared with';
  exception when others then out := out || E'\nPASS | patient cannot write to a doctor it is not shared with'; end;
  begin
    insert into public.share_messages (summary_id, doctor_id, body, sender, patient_id) values (s1, d1, 'pretend', 'doctor', pat);
    out := out || E'\nFAIL | patient cannot pretend to be the doctor';
  exception when others then out := out || E'\nPASS | patient cannot pretend to be the doctor'; end;
  begin
    update public.share_messages set body = 'changed' where summary_id = s1;
    get diagnostics n = row_count;
    out := out || E'\n' || case when n = 0 then 'PASS' else 'FAIL' end || ' | messages cannot be edited';
  exception when others then out := out || E'\nPASS | messages cannot be edited'; end;
  begin
    delete from public.share_messages where summary_id = s1;
    get diagnostics n = row_count;
    out := out || E'\n' || case when n = 0 then 'PASS' else 'FAIL' end || ' | messages cannot be deleted';
  exception when others then out := out || E'\nPASS | messages cannot be deleted'; end;
  reset role;

  -- Amina reads and replies; history gets "replied" once.
  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.share_messages where summary_id = s1;
  out := out || E'\n' || case when n = 1 then 'PASS' else 'FAIL ' || n end || ' | the doctor reads the patient''s message';
  insert into public.share_messages (summary_id, doctor_id, body) values (s1, d1, 'Please drink water and rest.');
  insert into public.share_messages (summary_id, doctor_id, body) values (s1, d1, 'Come on Sunday if it continues.');
  select string_agg(sender, ',' order by id) into t from public.share_messages where summary_id = s1;
  out := out || E'\n' || case when t = 'patient,doctor,doctor' then 'PASS' else 'FAIL ' || coalesce(t, 'none') end || ' | doctor replies (twice)';
  select count(*) into n from public.share_events;
  out := out || E'\n' || case when n = 0 then 'PASS' else 'FAIL ' || n end || ' | doctor still cannot read the access history';
  begin
    insert into public.share_messages (summary_id, doctor_id, body) values (s1, d2, 'as Babul');
    out := out || E'\nFAIL | a doctor cannot write as another doctor';
  exception when others then out := out || E'\nPASS | a doctor cannot write as another doctor'; end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.share_events where summary_id = s1 and kind = 'noted';
  out := out || E'\n' || case when n = 1 then 'PASS' else 'FAIL ' || n end || ' | history says the doctor replied once, not per message';
  select count(*) into n from public.share_messages where summary_id = s1;
  out := out || E'\n' || case when n = 3 then 'PASS' else 'FAIL ' || n end || ' | the patient sees the whole conversation';
  reset role;

  -- Nobody else sees anything.
  foreach c in array array[other, d2, waiting] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.share_messages;
    out := out || E'\n' || case when n = 0 then 'PASS' else 'FAIL ' || n end || ' | another account sees none of it (' ||
      case when c = other then 'other patient' when c = d2 then 'other doctor' else 'unchecked doctor' end || ')';
    reset role;
  end loop;

  -- The patient stops sharing: Amina sees nothing and cannot write; the patient keeps it and cannot write either.
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.summary_shares set revoked_at = now() where summary_id = s1 and revoked_at is null;
  select count(*) into n from public.share_messages where summary_id = s1;
  out := out || E'\n' || case when n = 3 then 'PASS' else 'FAIL ' || n end || ' | after stopping, the patient keeps the conversation';
  begin
    insert into public.share_messages (summary_id, doctor_id, body) values (s1, d1, 'after stop');
    out := out || E'\nFAIL | after stopping, the patient cannot write';
  exception when others then out := out || E'\nPASS | after stopping, the patient cannot write'; end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.share_messages;
  out := out || E'\n' || case when n = 0 then 'PASS' else 'FAIL ' || n end || ' | after stopping, the doctor sees nothing';
  begin
    insert into public.share_messages (summary_id, doctor_id, body) values (s1, d1, 'after stop');
    out := out || E'\nFAIL | after stopping, the doctor cannot write';
  exception when others then out := out || E'\nPASS | after stopping, the doctor cannot write'; end;
  reset role;

  -- Sharing again with Amina brings the same conversation back to her.
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.summary_shares (summary_id, doctor_id) values (s1, d1);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.share_messages where summary_id = s1;
  out := out || E'\n' || case when n = 3 then 'PASS' else 'FAIL ' || n end || ' | sharing again brings the same conversation back';
  reset role;

  -- A rejected doctor loses it at once.
  perform set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.review_doctor(d1, 'rejected', 'Test reason'); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.share_messages;
  out := out || E'\n' || case when n = 0 then 'PASS' else 'FAIL ' || n end || ' | a rejected doctor sees nothing';
  reset role;

  -- The old note box is closed for writing.
  perform set_config('request.jwt.claims', json_build_object('sub', d2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.summary_reviews (summary_id, body) values (s1, 'old way');
    out := out || E'\nFAIL | the old single-note box takes no new notes';
  exception when others then out := out || E'\nPASS | the old single-note box takes no new notes'; end;
  reset role;

  -- Signed-out visitors get nothing.
  set local role anon;
  begin
    perform 1 from public.share_messages limit 1;
    out := out || E'\nFAIL | signed-out visitors cannot read conversations';
  exception when others then out := out || E'\nPASS | signed-out visitors cannot read conversations'; end;
  reset role;

  raise exception 'RESULTS%', out;
end $$;
