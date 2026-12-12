-- Access tests for 0041: Navigator appointment requests, saved places and preferences.
-- Made-up accounts; everything is undone at the end (the block ends by raising its results).
do $$
declare
  p uuid := gen_random_uuid();   -- patient
  p2 uuid := gen_random_uuid();  -- another patient
  d uuid := gen_random_uuid();   -- approved doctor
  w uuid := gen_random_uuid();   -- doctor still waiting for the owner's check
  adm uuid := (select user_id from private.admins limit 1);
  ver text := (select value from private.app_settings where key = 'consent_version');
  today date := (now() at time zone 'Asia/Dhaka')::date;
  c uuid; ap uuid; n int; s text; sp uuid;
  out text := '';
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  insert into auth.users (id, email) values (p, 'p.t41@example.com'), (p2, 'p2.t41@example.com'), (d, 'd.t41@example.com'), (w, 'w.t41@example.com');
  foreach c in array array[p, p2, d, w] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    reset role;
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.apply_as_doctor('medicine', 'A-41411', 'Test Hospital, Dhaka', array['en', 'bn']);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', w, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.apply_as_doctor('medicine', 'A-41412', 'Test Clinic, Dhaka', array['bn']);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  perform public.review_doctor(d, 'approved', null);
  reset role;

  -- The patient asks for an appointment.
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.request_appointment(d, 'Headache for three days', today + 2, 'morning', 'in_person') into ap;
  select m.status into s from public.my_appointments() m where m.id = ap;
  insert into r values ('a new request is "requested", not confirmed', case when s = 'requested' then 'PASS' else 'FAIL ' || coalesce(s, 'null') end);
  begin
    perform public.request_appointment(d, 'Another request', today + 3, 'any', 'online');
    insert into r values ('one open request per doctor', 'FAIL');
  exception when others then insert into r values ('one open request per doctor', case when sqlerrm = 'already_requested' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.request_appointment(w, 'Fever and cough', today + 1, 'any', 'online');
    insert into r values ('a doctor not yet checked cannot get requests', 'FAIL');
  exception when others then insert into r values ('a doctor not yet checked cannot get requests', case when sqlerrm = 'no_doctor' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.request_appointment(d, 'Fever', today - 1, 'any', 'online');
    insert into r values ('a day in the past is refused', 'FAIL');
  exception when others then insert into r values ('a day in the past is refused', case when sqlerrm in ('bad_day', 'already_requested') then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform 1 from public.appointment_requests;
    insert into r values ('the table itself is closed to the app', 'FAIL');
  exception when others then insert into r values ('the table itself is closed to the app', 'PASS');
  end;
  -- The patient cannot confirm their own request.
  begin
    perform public.answer_appointment(ap, true, now() + interval '2 days', null);
    insert into r values ('a patient cannot confirm a request', 'FAIL');
  exception when others then insert into r values ('a patient cannot confirm a request', case when sqlerrm = 'not_allowed' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;

  -- Another patient sees nothing of it and cannot cancel it.
  perform set_config('request.jwt.claims', json_build_object('sub', p2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.my_appointments();
  insert into r values ('another patient sees none of it', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.cancel_appointment(ap);
    insert into r values ('another patient cannot cancel it', 'FAIL');
  exception when others then insert into r values ('another patient cannot cancel it', case when sqlerrm = 'not_found' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;

  -- The waiting doctor sees nothing; the approved doctor sees the request and confirms a time.
  perform set_config('request.jwt.claims', json_build_object('sub', w, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform count(*) from public.doctor_appointments();
    insert into r values ('a doctor not yet checked sees no requests', 'FAIL');
  exception when others then insert into r values ('a doctor not yet checked sees no requests', case when sqlerrm = 'not_allowed' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.doctor_appointments() x where x.id = ap and x.reason = 'Headache for three days';
  insert into r values ('the doctor sees the request', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.answer_appointment(ap, true, now() - interval '1 hour', null);
    insert into r values ('a confirmed time must be in the future', 'FAIL');
  exception when others then insert into r values ('a confirmed time must be in the future', case when sqlerrm = 'bad_time' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  perform public.answer_appointment(ap, true, now() + interval '2 days', 'Please bring old reports.');
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select m.status || '|' || coalesce(m.doctor_note, '') into s from public.my_appointments() m where m.id = ap;
  insert into r values ('the patient sees the doctor''s confirmation', case when s = 'confirmed|Please bring old reports.' then 'PASS' else 'FAIL ' || coalesce(s, 'null') end);
  select count(*) into n from public.my_access_history() h where h.action in ('appointment_requested', 'appointment_confirmed');
  insert into r values ('both steps are in the patient''s history', case when n = 2 then 'PASS' else 'FAIL ' || n end);
  perform public.cancel_appointment(ap);
  select m.status into s from public.my_appointments() m where m.id = ap;
  insert into r values ('the patient can cancel', case when s = 'cancelled' then 'PASS' else 'FAIL ' || s end);

  -- Saved places.
  select public.save_place('hospital', 'way/123456', 'Test Medical College Hospital', 'Road 1', '01700000000', 23.8, 90.4, true) into sp;
  perform public.save_place('hospital', 'way/123456', 'Test Medical College Hospital (renamed)', 'Road 1', null, 23.8, 90.4, true);
  select count(*) into n from public.saved_places s2 where s2.owner_id = p;
  insert into r values ('saving the same place twice keeps one', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  perform public.save_place('doctor', d::text, 'Dr Test', null, null, null, null, false);
  begin
    perform public.save_place('doctor', w::text, 'Dr Waiting', null, null, null, null, false);
    insert into r values ('a doctor not yet checked cannot be saved', 'FAIL');
  exception when others then insert into r values ('a doctor not yet checked cannot be saved', case when sqlerrm = 'no_doctor' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.save_place('hospital', 'javascript:alert(1)', 'Bad', null, null, 23.8, 90.4, false);
    insert into r values ('only real map ids are saved', 'FAIL');
  exception when others then insert into r values ('only real map ids are saved', case when sqlerrm = 'bad_place' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    insert into public.saved_places (owner_id, kind, ref, name) values (p, 'hospital', 'node/1', 'Direct');
    insert into r values ('places can only be saved through BiLuna''s checks', 'FAIL');
  exception when others then insert into r values ('places can only be saved through BiLuna''s checks', 'PASS');
  end;
  insert into public.navigator_prefs (owner_id, area, wheelchair) values (p, 'Mirpur, Dhaka', true);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', p2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.saved_places;
  insert into r values ('another person sees none of the saved places', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.navigator_prefs;
  insert into r values ('another person sees none of the preferences', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  delete from public.saved_places where id = sp;
  reset role;
  select count(*) into n from public.saved_places where id = sp;
  insert into r values ('another person cannot remove a saved place', case when n = 1 then 'PASS' else 'FAIL ' || n end);

  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select x.n into n from public.my_data_summary() x where x.kind = 'saved_places';
  insert into r values ('My data counts saved places', case when n = 2 then 'PASS' else 'FAIL ' || n end);
  select jsonb_array_length(public.my_data_export() -> 'appointment_requests') into n;
  insert into r values ('the download includes appointment requests', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  reset role;

  select string_agg(step || ': ' || result, E'\n' order by step) into out from r;
  select count(*) into n from r where result <> 'PASS';
  raise exception 'RESULTS (% failed of %)%', n, (select count(*) from r), E'\n' || out;
end;
$$;
