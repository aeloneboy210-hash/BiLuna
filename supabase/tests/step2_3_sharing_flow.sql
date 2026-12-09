-- Steps 2 and 3, end to end in the database, with made-up accounts. Ends with an error that lists the results, so
-- every change is undone, even through a tool that commits. Every line should say PASS. (8 Dec 2026: 11 PASS; 9 Dec: switched to the conversation table.)
do $$
declare
  admin uuid := (select user_id from private.admins limit 1);
  pat uuid := gen_random_uuid(); d1 uuid := gen_random_uuid(); d2 uuid := gen_random_uuid();
  ver text := (select value from private.app_settings where key = 'consent_version');
  s1 uuid; s2 uuid; s3 uuid; n int; m int; t text; out text := '';
  c uuid;
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (pat, 'p.s3@example.com', '{"full_name":"Test Patient"}'), (d1, 'd1.s3@example.com', '{"full_name":"Amina Test"}'), (d2, 'd2.s3@example.com', '{"full_name":"Babul Test"}');
  foreach c in array array[pat, d1, d2] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated; perform public.record_consent(ver); reset role;
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.apply_as_doctor('medicine', 'S-30001', 'Clinic A', array['en','bn']); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', d2, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.apply_as_doctor('dentistry', 'S-30002', 'Clinic B', array['bn']); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.review_doctor(d1, 'approved', null); perform public.review_doctor(d2, 'approved', null); reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.profiles p join public.doctor_details d on d.doctor_id = p.id where p.id in (d1, d2) and p.role = 'doctor';
  out := out || E'\n' || case when n = 2 then 'PASS' else 'FAIL ' || n end || ' | picker shows both test doctors with their details';
  insert into public.consult_summaries (patient_name, lang, content) values ('Test', 'en', '{"concern":"one"}') returning id into s1;
  insert into public.consult_summaries (patient_name, lang, content) values ('Test', 'en', '{"concern":"two"}') returning id into s2;
  insert into public.consult_summaries (patient_name, lang, content) values ('Test', 'en', '{"concern":"three"}') returning id into s3;
  insert into public.summary_shares (summary_id, doctor_id) values (s1, d1), (s2, d1), (s3, d1);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.record_summary_opened(s1);
  insert into public.share_messages (summary_id, doctor_id, body) values (s1, d1, 'Please come on Sunday.');
  select count(*) into n from public.summary_shares where doctor_id = d1 and revoked_at is null;
  select count(distinct summary_id) into m from public.share_messages where doctor_id = d1 and sender = 'doctor';
  out := out || E'\n' || case when n = 3 and m = 1 then 'PASS' else 'FAIL ' || n || '/' || m end || ' | doctor home: 3 shared, so New 2 and Answered 1';
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', d2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.summary_shares where doctor_id = d2;
  select count(*) into m from public.consult_summaries where id in (s1, s2, s3);
  out := out || E'\n' || case when n = 0 and m = 0 then 'PASS' else 'FAIL' end || ' | the other doctor sees none of it';
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select p.display_name into t from public.share_messages r join public.profiles p on p.id = r.doctor_id where r.summary_id = s1 and r.patient_id = pat and r.sender = 'doctor';
  out := out || E'\n' || case when t = 'Amina Test' then 'PASS' else 'FAIL ' || coalesce(t, 'none') end || ' | patient sees the note with the doctor''s name';
  select string_agg(kind, ',' order by id) into t from public.share_events where summary_id = s1 and patient_id = pat;
  out := out || E'\n' || case when t = 'shared,opened,noted' then 'PASS' else 'FAIL ' || coalesce(t, 'none') end || ' | history: shared, opened, noted';
  update public.summary_shares set revoked_at = now() where summary_id = s2 and patient_id = pat and doctor_id <> d2 and revoked_at is null;
  insert into public.summary_shares (summary_id, doctor_id) values (s2, d2);
  select string_agg(kind || ':' || case when doctor_id = d1 then 'A' when doctor_id = d2 then 'B' else '?' end, ',' order by id) into t from public.share_events where summary_id = s2;
  out := out || E'\n' || case when t = 'shared:A,stopped:A,shared:B' then 'PASS' else 'FAIL ' || coalesce(t, 'none') end || ' | switching doctor: stopped Amina, then shared with Babul';
  select count(*) into n from public.summary_shares where summary_id = s2 and revoked_at is null;
  out := out || E'\n' || case when n = 1 then 'PASS' else 'FAIL ' || n end || ' | only one doctor at a time';
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.summary_shares where doctor_id = d1 and revoked_at is null;
  select count(*) into m from public.consult_summaries where id = s2;
  out := out || E'\n' || case when n = 2 and m = 0 then 'PASS' else 'FAIL ' || n || '/' || m end || ' | after the switch Amina keeps 2 and can no longer open the moved one';
  begin
    update public.doctor_details set workplace = 'Hacked' where doctor_id = d2;
    get diagnostics n = row_count;
    out := out || E'\n' || case when n = 0 then 'PASS' else 'FAIL' end || ' | a doctor cannot edit another doctor''s profile';
  exception when others then out := out || E'\nPASS | a doctor cannot edit another doctor''s profile'; end;
  perform public.update_my_doctor_profile('Clinic A, Dhaka', array['en'], 'Sundays and Tuesdays.');
  select workplace || '|' || bio into t from public.doctor_details where doctor_id = d1;
  out := out || E'\n' || case when t = 'Clinic A, Dhaka|Sundays and Tuesdays.' then 'PASS' else 'FAIL ' || coalesce(t,'none') end || ' | a doctor edits their own profile';
  begin
    perform public.update_my_doctor_profile('Clinic A', array['en'], repeat('x', 401));
    out := out || E'\nFAIL | about-me over 400 letters is refused';
  exception when others then out := out || E'\nPASS | about-me over 400 letters is refused (' || sqlerrm || ')'; end;
  reset role;
  raise exception 'RESULTS%', out;
end $$;
