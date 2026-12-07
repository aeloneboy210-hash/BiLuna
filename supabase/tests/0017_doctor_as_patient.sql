-- Access tests for 0017_doctor_as_patient. Made-up accounts only. The block always ends with an error that
-- lists the results, so every change it made is undone, even when run through a tool that commits.
-- Every line should say PASS.
do $$
declare
  admin uuid := (select user_id from private.admins limit 1);
  pat uuid := gen_random_uuid();     -- an ordinary patient
  wait uuid := gen_random_uuid();    -- a doctor still waiting for the owner's check
  appr uuid := gen_random_uuid();    -- an approved doctor
  conv uuid := gen_random_uuid();    -- a patient who already chats, then joins as a doctor
  ver text := (select value from private.app_settings where key = 'consent_version');
  pat_summ uuid; wait_summ uuid; appr_summ uuid; c uuid; n int; s text;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated;
  if admin is null then raise exception 'setup missing'; end if;
  insert into auth.users (id, email) values
    (pat, 'pat.t17@example.com'), (wait, 'wait.t17@example.com'), (appr, 'appr.t17@example.com'), (conv, 'conv.t17@example.com');

  -- Everyone agrees to the terms; the doctors apply.
  foreach c in array array[pat, wait, appr, conv] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    reset role;
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', wait, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.apply_as_doctor('medicine', 'T-17001', 'Test Clinic', array['en']);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', appr, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.apply_as_doctor('medicine', 'T-17002', 'Test Clinic', array['en']);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.review_doctor(appr, 'approved', null);
  reset role;

  -- The patient has a summary and shares it with the approved doctor.
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.consult_summaries (patient_name, lang, content) values ('Test', 'en', '{}') returning id into pat_summ;
  insert into public.summary_shares (summary_id, doctor_id) values (pat_summ, appr);
  reset role;

  -- A doctor still waiting for the check uses BiLuna for their own health.
  perform set_config('request.jwt.claims', json_build_object('sub', wait, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.conversations (title) values ('My own headache') returning id into c;
    insert into public.messages (conversation_id, author, body, lang) values (c, 'patient', 'I have a headache', 'en');
    select count(*) into n from public.messages where conversation_id = c;
    insert into r values ('waiting doctor chats about their own health', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  exception when others then insert into r values ('waiting doctor chats about their own health', 'FAIL ' || sqlerrm); end;
  begin
    insert into public.health_profiles (age, allergies) values (40, 'none');
    select count(*) into n from public.health_profiles where patient_id = wait;
    insert into r values ('waiting doctor keeps their own health profile', case when n = 1 then 'PASS' else 'FAIL' end);
  exception when others then insert into r values ('waiting doctor keeps their own health profile', 'FAIL ' || sqlerrm); end;
  begin
    insert into public.consult_summaries (patient_name, lang, content) values ('Me', 'en', '{}') returning id into wait_summ;
    select count(*) into n from public.consult_summaries where id = wait_summ;
    insert into r values ('waiting doctor makes their own summary', case when n = 1 then 'PASS' else 'FAIL' end);
  exception when others then insert into r values ('waiting doctor makes their own summary', 'FAIL ' || sqlerrm); end;
  begin
    insert into public.summary_shares (summary_id, doctor_id) values (wait_summ, appr);
    insert into r values ('waiting doctor shares their own summary with an approved doctor', 'PASS');
  exception when others then insert into r values ('waiting doctor shares their own summary with an approved doctor', 'FAIL ' || sqlerrm); end;
  select count(*) into n from public.consult_summaries where id = pat_summ;
  insert into r values ('waiting doctor still cannot read a patient''s summary', case when n = 0 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.profiles where id = appr;
  insert into r values ('waiting doctor sees approved doctors to share with', case when n = 1 then 'PASS' else 'FAIL' end);
  begin
    perform public.admin_doctors();
    insert into r values ('waiting doctor still cannot open the admin list', 'FAIL');
  exception when others then insert into r values ('waiting doctor still cannot open the admin list', 'PASS'); end;
  reset role;

  -- The approved doctor: doctor side and own health side, kept apart.
  perform set_config('request.jwt.claims', json_build_object('sub', appr, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.consult_summaries where id = pat_summ;
  insert into r values ('approved doctor still reads what a patient shared', case when n = 1 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.consult_summaries where id = wait_summ;
  insert into r values ('approved doctor reads what a doctor-as-patient shared', case when n = 1 then 'PASS' else 'FAIL' end);
  insert into public.conversations (title) values ('My own back pain') returning id into c;
  insert into public.messages (conversation_id, author, body, lang) values (c, 'patient', 'My back hurts', 'en');
  insert into public.consult_summaries (patient_name, lang, content) values ('Me', 'en', '{}') returning id into appr_summ;
  select count(*) into n from public.conversations where patient_id = appr;
  insert into r values ('approved doctor chats about their own health', case when n = 1 then 'PASS' else 'FAIL' end);
  begin
    insert into public.summary_shares (summary_id, doctor_id) values (appr_summ, appr);
    insert into r values ('a doctor cannot share a summary with themselves', 'FAIL');
  exception when others then insert into r values ('a doctor cannot share a summary with themselves', 'PASS'); end;
  select count(*) into n from public.conversations where patient_id <> appr;
  insert into r values ('approved doctor cannot see anyone else''s chats', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.health_profiles where patient_id <> appr;
  insert into r values ('approved doctor cannot see anyone else''s health profile', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  reset role;

  -- The patient and other doctors never see a doctor's own health side.
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.conversations where patient_id in (wait, appr);
  insert into r values ('patient cannot see a doctor''s own chats', case when n = 0 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.consult_summaries where id in (wait_summ, appr_summ);
  insert into r values ('patient cannot see a doctor''s own summaries', case when n = 0 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.health_profiles where patient_id in (wait, appr);
  insert into r values ('patient cannot see a doctor''s health profile', case when n = 0 then 'PASS' else 'FAIL' end);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', wait, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.conversations where patient_id = appr;
  insert into r values ('one doctor cannot see another doctor''s own chats', case when n = 0 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.consult_summaries where id = appr_summ;
  insert into r values ('one doctor cannot see another doctor''s own summaries', case when n = 0 then 'PASS' else 'FAIL' end);
  reset role;

  -- A patient who already chats can now join as a doctor and keeps their chats.
  perform set_config('request.jwt.claims', json_build_object('sub', conv, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.conversations (title) values ('Old chat') returning id into c;
  insert into public.messages (conversation_id, author, body, lang) values (c, 'patient', 'Hello', 'en');
  begin
    perform public.apply_as_doctor('dentistry', 'T-17003', 'Smile Dental Care', array['bn']);
    insert into r values ('a patient with chats can join as a doctor', 'PASS');
  exception when others then insert into r values ('a patient with chats can join as a doctor', 'FAIL ' || sqlerrm); end;
  select count(*) into n from public.messages where conversation_id = c;
  insert into r values ('their old chat is still theirs after joining', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  reset role;

  -- Rejected: own health side stays, doctor side goes.
  perform set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.review_doctor(appr, 'rejected', 'Test reason');
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', appr, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.consult_summaries where id = pat_summ;
  insert into r values ('rejected doctor loses what patients shared', case when n = 0 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.consult_summaries where id = appr_summ;
  insert into r values ('rejected doctor keeps their own summary', case when n = 1 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.conversations where patient_id = appr;
  insert into r values ('rejected doctor keeps their own chats', case when n = 1 then 'PASS' else 'FAIL' end);
  reset role;

  raise exception 'RESULTS%', (select string_agg(E'\n' || result || ' | ' || step, '') from r);
end $$;
