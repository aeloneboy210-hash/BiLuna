-- Access tests for 0016_doctor_portal. Made-up accounts only. The block always ends with an error that
-- lists the results, so every change it made is undone, even when run through a tool that commits.
-- Every line should say PASS.
do $$
declare
  admin uuid := (select user_id from private.admins limit 1);
  demo_pat uuid := (select id from auth.users where email = 'patient@biluna.demo');
  demo_doc uuid := (select id from auth.users where email = 'doctor@biluna.demo');
  pat uuid := gen_random_uuid();
  doc uuid := gen_random_uuid();
  busy uuid := gen_random_uuid();
  ver text := (select value from private.app_settings where key = 'consent_version');
  summ uuid; c uuid; n int; s text;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated;
  if admin is null or demo_pat is null or demo_doc is null then raise exception 'setup missing'; end if;

  insert into auth.users (id, email) values (pat, 'pat.test@example.com'), (doc, 'doc.test@example.com'), (busy, 'busy.test@example.com');

  -- A real patient with a summary.
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.record_consent(ver);
  insert into public.consult_summaries (patient_name, lang, content) values ('Test', 'en', '{}') returning id into summ;
  reset role;

  -- A new account applies as a doctor.
  perform set_config('request.jwt.claims', json_build_object('sub', doc, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.apply_as_doctor('medicine', 'a- 12345', 'Test Clinic', array['en']);
  select status into s from public.doctor_details where doctor_id = doc;
  insert into r values ('applying puts the doctor on "waiting for check"', case when s = 'pending' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  select bmdc_number into s from public.doctor_details where doctor_id = doc;
  insert into r values ('BMDC number tidied (A-12345)', case when s = 'A-12345' then 'PASS' else 'FAIL ' || s end);
  begin
    perform public.apply_as_doctor('medicine', 'A-12345', 'Test Clinic', array['en']);
    insert into r values ('cannot apply twice', 'FAIL');
  exception when others then insert into r values ('cannot apply twice', 'PASS'); end;
  begin
    perform public.admin_doctors();
    insert into r values ('doctor cannot open the admin list', 'FAIL');
  exception when others then insert into r values ('doctor cannot open the admin list', 'PASS'); end;
  begin
    perform public.review_doctor(doc, 'approved', null);
    insert into r values ('doctor cannot approve themselves', 'FAIL');
  exception when others then insert into r values ('doctor cannot approve themselves', 'PASS'); end;
  begin
    insert into public.doctor_details (doctor_id, specialty, bmdc_number, workplace, languages, status)
    values (doc, 'medicine', 'B-1', 'X', array['en'], 'approved');
    insert into r values ('doctor cannot write their own status', 'FAIL');
  exception when others then insert into r values ('doctor cannot write their own status', 'PASS'); end;
  reset role;

  -- The patient cannot see or share with the unchecked doctor.
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.profiles where id = doc;
  insert into r values ('patient cannot see an unchecked doctor', case when n = 0 then 'PASS' else 'FAIL' end);
  begin
    insert into public.summary_shares (summary_id, doctor_id) values (summ, doc);
    insert into r values ('patient cannot share with an unchecked doctor', 'FAIL');
  exception when others then insert into r values ('patient cannot share with an unchecked doctor', 'PASS'); end;
  reset role;

  -- The admin checks.
  perform set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.admin_doctors() where doctor_id = doc;
  insert into r values ('admin sees the waiting doctor', case when n = 1 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.admin_doctors() where doctor_id = demo_doc;
  insert into r values ('admin list hides the demo doctor', case when n = 0 then 'PASS' else 'FAIL' end);
  begin
    perform public.review_doctor(admin, 'approved', null);
    insert into r values ('admin cannot approve their own account', 'FAIL');
  exception when others then insert into r values ('admin cannot approve their own account', case when sqlerrm = 'not_yourself' then 'PASS' else 'FAIL ' || sqlerrm end); end;
  perform public.review_doctor(doc, 'approved', null);
  reset role;
  select count(*) into n from private.doctor_decisions where doctor_id = doc and decision = 'approved';
  insert into r values ('approval is recorded', case when n = 1 then 'PASS' else 'FAIL' end);

  -- Approved: the patient sees the doctor and shares.
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.profiles where id = doc;
  insert into r values ('patient sees the approved doctor', case when n = 1 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.doctor_details where doctor_id = doc;
  insert into r values ('patient sees the approved doctor''s details', case when n = 1 then 'PASS' else 'FAIL' end);
  insert into public.summary_shares (summary_id, doctor_id) values (summ, doc);
  insert into r values ('patient can share with the approved doctor', 'PASS');
  reset role;

  -- The doctor opens it and writes a note.
  perform set_config('request.jwt.claims', json_build_object('sub', doc, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.consult_summaries where id = summ;
  insert into r values ('approved doctor reads the shared summary', case when n = 1 then 'PASS' else 'FAIL' end);
  perform public.record_summary_opened(summ);
  perform public.record_summary_opened(summ);
  -- Since 0018 the doctor writes in the conversation (the old note box closes in 0019).
  insert into public.share_messages (summary_id, doctor_id, body) values (summ, doc, 'Please see me on Sunday.');
  select count(*) into n from public.share_events;
  insert into r values ('doctor cannot read the access history', case when n = 0 then 'PASS' else 'FAIL' end);
  reset role;

  -- The patient's access history.
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select string_agg(kind, ',' order by id) into s from public.share_events where summary_id = summ;
  insert into r values ('history: shared, opened (once), noted', case when s = 'shared,opened,noted' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  begin
    insert into public.share_events (summary_id, patient_id, kind) values (summ, pat, 'stopped');
    insert into r values ('patient cannot write fake history', 'FAIL');
  exception when others then insert into r values ('patient cannot write fake history', 'PASS'); end;
  reset role;

  -- The admin rejects: a reason is needed, sharing ends at once.
  perform set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.review_doctor(doc, 'rejected', '  ');
    insert into r values ('rejecting needs a reason', 'FAIL');
  exception when others then insert into r values ('rejecting needs a reason', 'PASS'); end;
  perform public.review_doctor(doc, 'rejected', 'BMDC number not found');
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', doc, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.consult_summaries where id = summ;
  insert into r values ('rejected doctor loses access at once', case when n = 0 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.share_messages where summary_id = summ;
  insert into r values ('rejected doctor cannot see their old note', case when n = 0 then 'PASS' else 'FAIL' end);
  perform public.apply_as_doctor('medicine', 'A-12346', 'Test Clinic', array['en', 'bn']);
  select status into s from public.doctor_details where doctor_id = doc;
  insert into r values ('rejected doctor can send again', case when s = 'pending' then 'PASS' else 'FAIL ' || s end);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.share_events where summary_id = summ and kind = 'stopped';
  insert into r values ('history shows the share ended', case when n = 1 then 'PASS' else 'FAIL' end);
  -- Since 0017: a patient with health data may join as a doctor and keeps their own chats.
  begin
    perform public.apply_as_doctor('medicine', 'C-55', 'X place', array['en']);
    select count(*) into n from public.consult_summaries where id = summ;
    insert into r values ('patient with health data can join as a doctor and keeps their summary', case when n = 1 then 'PASS' else 'FAIL' end);
  exception when others then insert into r values ('patient with health data can join as a doctor and keeps their summary', 'FAIL ' || sqlerrm); end;
  reset role;

  -- Demo side stays separate.
  perform set_config('request.jwt.claims', json_build_object('sub', demo_pat, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.profiles where id = demo_doc;
  insert into r values ('demo patient still sees demo doctor', case when n = 1 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.profiles where id = doc;
  insert into r values ('demo patient never sees real doctors', case when n = 0 then 'PASS' else 'FAIL' end);
  begin
    perform public.apply_as_doctor('medicine', 'C-1', 'X place', array['en']);
    insert into r values ('demo account cannot apply', 'FAIL');
  exception when others then insert into r values ('demo account cannot apply', 'PASS'); end;
  reset role;

  -- Another new account, same BMDC number as a live application.
  perform set_config('request.jwt.claims', json_build_object('sub', busy, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.apply_as_doctor('dentistry', 'A-12346', 'Smile Dental Care', array['bn']);
    insert into r values ('a BMDC number already waiting cannot be reused', 'FAIL');
  exception when others then insert into r values ('a BMDC number already waiting cannot be reused', 'PASS'); end;
  select count(*) into n from public.doctor_details;
  insert into r values ('a patient account sees no doctor applications', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  reset role;

  raise exception 'RESULTS%', (select string_agg(E'\n' || result || ' | ' || step, '') from r);
end $$;
