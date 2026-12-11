-- Access tests for 0034: the protected audit log. Made-up accounts; everything is undone at the end.
do $$
declare
  a uuid := gen_random_uuid();   -- patient
  ph uuid := gen_random_uuid();  -- pharmacist
  o uuid := gen_random_uuid();   -- pharmacy owner
  h uuid := gen_random_uuid();   -- family helper
  x uuid := gen_random_uuid();   -- stranger
  adm uuid := (select user_id from private.admins limit 1);
  ver text := (select value from private.app_settings where key = 'consent_version');
  c uuid; q uuid; pid uuid; rq uuid; cd text; i1 bigint; inv uuid; n int; s text; b boolean; before bigint; bad bigint;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  select count(*) into before from private.audit_log;
  insert into auth.users (id, email) values (a, 'a.t34@example.com'), (ph, 'ph.t34@example.com'), (o, 'o.t34@example.com'), (h, 'h.t34@example.com'), (x, 'x.t34@example.com');
  foreach c in array array[a, ph, o, h, x] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    reset role;
  end loop;

  -- A pharmacist and a pharmacy join and are approved by the owner.
  perform set_config('request.jwt.claims', json_build_object('sub', ph, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.apply_as_pharmacist('A-34341', 'Test Pharma', array['en']);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.apply_as_pharmacy('Audit Test Pharmacy', 'Mirpur', 'Road 1, Mirpur', 'DC-T34-1', null);
  select m.id into pid from public.my_pharmacy() m;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.review_pharmacist(ph, 'approved', null);
  perform public.review_pharmacy(pid, 'approved', null);
  reset role;
  select count(*) into n from private.audit_log where subject in (ph, o) and action = 'admin_approved' and actor = adm and actor_role = 'admin';
  insert into r values ('the owner''s approvals are logged', case when n = 2 then 'PASS' else 'FAIL ' || n end);

  -- The patient asks a pharmacist, sends a list to a pharmacy, invites a helper, and BiLuna uses the profile.
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.set_my_username('rafiq_t34');
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.ask_pharmacist('Can I take Napa with Seclo?', null, 'en') into q;
  select z.id, z.code into rq, cd from public.send_pharmacy_request(pid, '[{"name":"Napa 500 mg","amount":"10 tablets"}]', null) z;
  perform public.invite_helper('rafiq_t34');
  insert into public.ai_events (kind, lang) values ('profile_used', 'en');
  perform public.log_my_action('data_downloaded');
  begin
    perform public.log_my_action('anything_else');
    insert into r values ('only known account actions can be logged', 'FAIL');
  exception when others then insert into r values ('only known account actions can be logged', case when sqlerrm = 'bad_action' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform count(*) from private.audit_log;
    insert into r values ('the log is closed to the browser', 'FAIL');
  exception when others then insert into r values ('the log is closed to the browser', 'PASS');
  end;
  reset role;
  select id into inv from public.medicine_helpers where patient_id = a;

  -- Others act on the patient's information.
  perform set_config('request.jwt.claims', json_build_object('sub', ph, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.pharmacist_reply(q, 'Usually fine together. Ask your doctor if unsure.');
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select (z.items -> 0 ->> 'id')::bigint into i1 from public.pharmacy_inbox() z where z.id = rq;
  perform public.answer_pharmacy_request(rq, jsonb_build_array(jsonb_build_object('id', i1, 'answer', 'have', 'price', 12)));
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.accept_helper_invite(inv);
  perform public.log_helper_view(a);
  perform public.log_helper_view(a);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.log_helper_view(a);
    insert into r values ('a stranger cannot pose as a helper', 'FAIL');
  exception when others then insert into r values ('a stranger cannot pose as a helper', case when sqlerrm = 'not_helper' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  select count(*) into n from public.my_access_history(100);
  insert into r values ('a stranger sees nothing of the patient''s history', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  reset role;

  -- The patient's own history.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select string_agg(z.action, ',' order by z.action) into s from public.my_access_history(100) z;
  insert into r values ('the patient sees every event about them',
    case when s = 'ai_used_profile,data_downloaded,helper_accepted,helper_invited,helper_viewed,pharmacist_replied,pharmacy_answered' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  select z.actor_name into s from public.my_access_history(100) z where z.action = 'helper_viewed';
  insert into r values ('a helper is shown by username, once a day', case when s = 'rafiq_t34' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  select z.actor_name into s from public.my_access_history(100) z where z.action = 'pharmacy_answered';
  insert into r values ('a pharmacy is shown by name', case when s = 'Audit Test Pharmacy' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  select z.actor_name into s from public.my_access_history(100) z where z.action = 'pharmacist_replied';
  insert into r values ('a pharmacist is not named', case when s is null then 'PASS' else 'FAIL ' || s end);
  select count(*) into n from public.my_access_history(100) z where z.by_me;
  insert into r values ('the patient''s own actions are marked as theirs', case when n >= 2 then 'PASS' else 'FAIL ' || n end);
  begin
    perform * from public.admin_audit_recent(10);
    insert into r values ('only the owner reads the whole log', 'FAIL');
  exception when others then insert into r values ('only the owner reads the whole log', case when sqlerrm = 'not_admin' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;

  -- Nobody can change or delete a row, not even the database owner by accident.
  begin
    update private.audit_log set action = 'hidden' where subject = a;
    insert into r values ('log rows cannot be changed', 'FAIL');
  exception when others then insert into r values ('log rows cannot be changed', case when sqlerrm = 'audit_log_is_append_only' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    delete from private.audit_log where subject = a;
    insert into r values ('log rows cannot be deleted', 'FAIL');
  exception when others then insert into r values ('log rows cannot be deleted', case when sqlerrm = 'audit_log_is_append_only' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;

  -- The chain checks out; a change made behind the database's back is found.
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select z.broken_at into bad from public.admin_verify_audit() z;
  insert into r values ('the owner''s chain check finds no break', case when bad is null then 'PASS' else 'FAIL at ' || bad end);
  select count(*) into n from public.admin_audit_recent(500) z where z.subject_name is not null;
  insert into r values ('the owner sees recent entries', case when n > 0 then 'PASS' else 'FAIL' end);
  reset role;
  alter table private.audit_log disable trigger audit_log_no_change;
  update private.audit_log set action = 'tampered' where subject = a and action = 'helper_viewed';
  alter table private.audit_log enable trigger audit_log_no_change;
  set local role authenticated;
  select z.broken_at into bad from public.admin_verify_audit() z;
  insert into r values ('tampering is detected', case when bad is not null then 'PASS' else 'FAIL' end);
  reset role;

  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin
    perform * from public.my_access_history(10);
    insert into r values ('signed-out visitors get no history', 'FAIL');
  exception when others then insert into r values ('signed-out visitors get no history', 'PASS');
  end;
  reset role;

  select string_agg(result || ' — ' || step, E'\n') into s from r;
  select count(*) into n from r where result <> 'PASS';
  raise exception 'RESULTS (% failed)%', n, E'\n' || s;
end;
$$;
