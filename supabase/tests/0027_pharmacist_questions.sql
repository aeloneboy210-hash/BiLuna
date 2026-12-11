-- Access tests for 0027: Ask a pharmacist. Made-up accounts only; the block always ends with an error listing the
-- results, so everything is undone. Every line should say PASS.
do $$
declare
  a uuid := gen_random_uuid();   -- patient
  p uuid := gen_random_uuid();   -- pharmacist 1
  p2 uuid := gen_random_uuid();  -- pharmacist 2
  x uuid := gen_random_uuid();   -- stranger
  adm uuid := (select user_id from private.admins limit 1);
  demo uuid := (select id from public.profiles where is_demo and role = 'patient' limit 1);
  ver text := (select value from private.app_settings where key = 'consent_version');
  q1 uuid; q2 uuid; q3 uuid; q4 uuid; c uuid; n int; s text; e text; b boolean;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  insert into auth.users (id, email) values
    (a, 'a.t27@example.com'), (p, 'p.t27@example.com'), (p2, 'p2.t27@example.com'), (x, 'x.t27@example.com');
  foreach c in array array[a, p, p2, x] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    reset role;
  end loop;

  -- Joining.
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.apply_as_pharmacist(' a- 12345 ', 'Lazz Pharma, Dhanmondi', array['bn', 'en']);
  select status || ' ' || reg_number into s from public.my_pharmacist_status();
  insert into r values ('a pharmacist joins and waits; number tidied', case when s = 'pending A-12345' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  begin
    perform public.apply_as_pharmacist('A-12345', 'Again', array['en']);
    insert into r values ('cannot apply twice', 'FAIL');
  exception when others then insert into r values ('cannot apply twice', case when sqlerrm = 'already_applied' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform * from public.pharmacist_desk();
    insert into r values ('a waiting pharmacist sees no questions', 'FAIL');
  exception when others then insert into r values ('a waiting pharmacist sees no questions', case when sqlerrm = 'not_pharmacist' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform count(*) from public.pharmacist_details;
    insert into r values ('the pharmacist table is closed to the browser', 'FAIL');
  exception when others then insert into r values ('the pharmacist table is closed to the browser', 'PASS');
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', p2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.apply_as_pharmacist('A-12345', 'Other place', array['en']);
    insert into r values ('a registration number in use is refused', 'FAIL');
  exception when others then insert into r values ('a registration number in use is refused', case when sqlerrm = 'reg_taken' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.apply_as_pharmacist('12 34 5x', 'Other place', array['en']);
    insert into r values ('a badly formed number is refused', 'FAIL');
  exception when others then insert into r values ('a badly formed number is refused', case when sqlerrm = 'bad_reg' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  perform public.apply_as_pharmacist('B-777', 'Tamanna Pharmacy', array['bn']);
  reset role;

  -- Only the owner decides.
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform * from public.admin_pharmacists();
    insert into r values ('others cannot list applications', 'FAIL');
  exception when others then insert into r values ('others cannot list applications', case when sqlerrm = 'not_admin' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.review_pharmacist(p, 'approved', null);
    insert into r values ('others cannot approve', 'FAIL');
  exception when others then insert into r values ('others cannot approve', case when sqlerrm = 'not_admin' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;

  -- The patient asks before any pharmacist is approved.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.ask_pharmacist('  Can I take Napa with Seclo?  ', array['Napa 500 mg', 'Seclo 20 mg'], 'en') into q1;
  select count(*) into n from public.my_pharmacist_questions();
  insert into r values ('the patient sees their own question', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.ask_pharmacist('hi', null, 'en');
    insert into r values ('a too-short question is refused', 'FAIL');
  exception when others then insert into r values ('a too-short question is refused', case when sqlerrm = 'bad_question' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform count(*) from public.pharmacist_questions;
    insert into r values ('the question table is closed to the browser', 'FAIL');
  exception when others then insert into r values ('the question table is closed to the browser', 'PASS');
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.my_pharmacist_questions();
  insert into r values ('a stranger sees no one else''s questions', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.pharmacist_reply(q1, 'I am not a pharmacist');
    insert into r values ('a stranger cannot reply', 'FAIL');
  exception when others then insert into r values ('a stranger cannot reply', case when sqlerrm = 'not_allowed' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  select public.close_pharmacist_question(q1) into b;
  insert into r values ('a stranger cannot close it', case when not b then 'PASS' else 'FAIL' end);
  select public.delete_my_pharmacist_question(q1) into b;
  insert into r values ('a stranger cannot delete it', case when not b then 'PASS' else 'FAIL' end);
  reset role;

  -- A waiting pharmacist cannot reply.
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.pharmacist_reply(q1, 'Hello');
    insert into r values ('an unchecked pharmacist cannot reply', 'FAIL');
  exception when others then insert into r values ('an unchecked pharmacist cannot reply', case when sqlerrm = 'not_allowed' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;

  -- The owner approves both.
  if adm is null then
    insert into r values ('owner account exists for the approval test', 'FAIL no admin');
  else
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.admin_pharmacists() where user_id in (p, p2);
    insert into r values ('the owner sees the applications', case when n = 2 then 'PASS' else 'FAIL ' || n end);
    begin
      perform public.review_pharmacist(p, 'rejected', '  ');
      insert into r values ('a rejection needs a reason', 'FAIL');
    exception when others then insert into r values ('a rejection needs a reason', case when sqlerrm = 'reason_needed' then 'PASS' else 'FAIL ' || sqlerrm end);
    end;
    perform public.review_pharmacist(p, 'approved', null);
    perform public.review_pharmacist(p2, 'approved', null);
    reset role;
  end if;

  -- The approved pharmacist sees the waiting question (no patient details) and takes it by replying.
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.pharmacist_desk() d where d.id = q1 and not d.mine and d.status = 'waiting';
  insert into r values ('an approved pharmacist sees the waiting question', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  perform public.pharmacist_reply(q1, 'Yes, they are usually fine together. Take Seclo before food.');
  select count(*) into n from public.pharmacist_desk() d where d.id = q1 and d.mine and d.status = 'open';
  insert into r values ('replying takes the question', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', p2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.pharmacist_desk() d where d.id = q1;
  insert into r values ('a taken question leaves other pharmacists'' desks', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.pharmacist_reply(q1, 'Me too');
    insert into r values ('another pharmacist cannot reply to a taken question', 'FAIL');
  exception when others then insert into r values ('another pharmacist cannot reply to a taken question', case when sqlerrm = 'taken' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  select public.close_pharmacist_question(q1) into b;
  insert into r values ('another pharmacist cannot close it', case when not b then 'PASS' else 'FAIL' end);
  -- A pharmacist's own question never shows on their desk.
  select public.ask_pharmacist('My own question as a patient', null, 'bn') into q4;
  select count(*) into n from public.pharmacist_desk() d where d.id = q4;
  insert into r values ('a pharmacist never gets their own question', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  reset role;

  -- The patient sees the reply and who gave it, and answers back.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.pharmacist_reply(q1, 'Thank you!');
  select jsonb_array_length(m.messages), (m.pharmacist_name is not null) into n, b from public.my_pharmacist_questions() m where m.id = q1;
  insert into r values ('the patient reads the replies and the pharmacist''s name', case when n = 2 and b then 'PASS' else 'FAIL ' || n end);
  select public.ask_pharmacist('Second question here', null, 'en') into q2;
  select public.ask_pharmacist('Third question here', null, 'en') into q3;
  begin
    perform public.ask_pharmacist('Fourth question here', null, 'en');
    insert into r values ('at most 3 open questions', 'FAIL');
  exception when others then insert into r values ('at most 3 open questions', case when sqlerrm = 'limit' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  select public.delete_my_pharmacist_question(q3) into b;
  insert into r values ('the patient can delete their question', case when b then 'PASS' else 'FAIL' end);
  reset role;

  -- A rejected pharmacist loses the desk; their open question goes back to waiting.
  if adm is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.review_pharmacist(p, 'rejected', 'Registration could not be confirmed');
    reset role;
    select status into s from public.pharmacist_questions where id = q1;
    insert into r values ('a rejected pharmacist''s question goes back to waiting', case when s = 'waiting' then 'PASS' else 'FAIL ' || s end);
    perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform * from public.pharmacist_desk();
      insert into r values ('a rejected pharmacist sees nothing', 'FAIL');
    exception when others then insert into r values ('a rejected pharmacist sees nothing', case when sqlerrm = 'not_pharmacist' then 'PASS' else 'FAIL ' || sqlerrm end);
    end;
    reset role;
  end if;

  -- Closing.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.close_pharmacist_question(q2) into b;
  insert into r values ('the patient can close their question', case when b then 'PASS' else 'FAIL' end);
  begin
    perform public.pharmacist_reply(q2, 'one more');
    insert into r values ('no replies after closing', 'FAIL');
  exception when others then insert into r values ('no replies after closing', case when sqlerrm = 'closed' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;

  -- Demo accounts and signed-out visitors.
  if demo is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', demo, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform public.ask_pharmacist('A demo question', null, 'en');
      insert into r values ('the shared demo account cannot ask', 'FAIL');
    exception when others then insert into r values ('the shared demo account cannot ask', case when sqlerrm = 'demo_account' then 'PASS' else 'FAIL ' || sqlerrm end);
    end;
    begin
      perform public.apply_as_pharmacist('C-1', 'Demo', array['en']);
      insert into r values ('the shared demo account cannot join', 'FAIL');
    exception when others then insert into r values ('the shared demo account cannot join', case when sqlerrm = 'demo_account' then 'PASS' else 'FAIL ' || sqlerrm end);
    end;
    reset role;
  end if;
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin
    perform public.ask_pharmacist('Signed out question', null, 'en');
    insert into r values ('signed-out visitors cannot ask', 'FAIL');
  exception when others then insert into r values ('signed-out visitors cannot ask', 'PASS');
  end;
  begin
    perform * from public.my_pharmacist_questions();
    insert into r values ('signed-out visitors read nothing', 'FAIL');
  exception when others then insert into r values ('signed-out visitors read nothing', 'PASS');
  end;
  reset role;

  select string_agg(step || ': ' || result, E'\n' order by result <> 'PASS' desc, step) into e from r;
  select count(*) filter (where result = 'PASS') || '/' || count(*) into s from r;
  raise exception 'RESULTS % %', s, E'\n' || e;
end;
$$;
