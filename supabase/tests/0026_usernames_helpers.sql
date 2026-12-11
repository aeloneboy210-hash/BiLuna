-- Access tests for 0025 + 0026: usernames and family helpers invited by username. Made-up accounts only; the block
-- always ends with an error listing the results, so everything is undone. Every line should say PASS.
do $$
declare
  a uuid := gen_random_uuid();   -- patient
  h uuid := gen_random_uuid();   -- helper
  x uuid := gen_random_uuid();   -- stranger
  ver text := (select value from private.app_settings where key = 'consent_version');
  today date := (now() at time zone 'Asia/Dhaka')::date;
  ma uuid; inv uuid; c uuid; n int; s text; ok boolean;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  insert into auth.users (id, email) values (a, 'a.t26@example.com'), (h, 'h.t26@example.com'), (x, 'x.t26@example.com');
  foreach c in array array[a, h, x] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    reset role;
  end loop;

  -- Usernames.
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.set_my_username(' @Rahim_T26 ') into s;
  insert into r values ('a username is set, tidied', case when s = 'ok' then 'PASS' else 'FAIL ' || s end);
  select username into s from public.usernames;
  insert into r values ('people read their own username', case when s = 'rahim_t26' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  select public.set_my_username('1abc') into s;
  insert into r values ('a username must start with a letter', case when s = 'invalid' then 'PASS' else 'FAIL ' || s end);
  select public.set_my_username('ab') into s;
  insert into r values ('too short is refused', case when s = 'invalid' then 'PASS' else 'FAIL ' || s end);
  select public.set_my_username('biluna_team') into s;
  insert into r values ('reserved names are refused', case when s = 'reserved' then 'PASS' else 'FAIL ' || s end);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.set_my_username('RAHIM_T26') into s;
  insert into r values ('a taken username is refused, case ignored', case when s = 'taken' then 'PASS' else 'FAIL ' || s end);
  select public.set_my_username('stranger_t26') into s;
  select count(*) into n from public.usernames;
  insert into r values ('nobody can list other usernames', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  reset role;

  -- The patient invites by username.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.set_my_username('amina_t26');
  insert into public.medicines (name, times) values ('Napa', array['08:00']) returning id into ma;
  insert into public.medicine_purchases (item, bought_on, price) values ('Napa', today, 10);
  select public.invite_helper('nobody_here_t26') into s;
  insert into r values ('an unknown username is not found', case when s = 'notFound' then 'PASS' else 'FAIL ' || s end);
  select public.invite_helper('amina_t26') into s;
  insert into r values ('you cannot invite yourself', case when s = 'self' then 'PASS' else 'FAIL ' || s end);
  select public.invite_helper('@Rahim_T26') into s;
  insert into r values ('an invitation is delivered by username', case when s = 'ok' then 'PASS' else 'FAIL ' || s end);
  select public.invite_helper('rahim_t26') into s;
  insert into r values ('the same person cannot be invited twice', case when s = 'exists' then 'PASS' else 'FAIL ' || s end);
  begin
    insert into public.medicine_helpers (patient_id, helper_id, status) values (a, h, 'active');
    insert into r values ('nobody can write a helper row directly', 'FAIL accepted');
  exception when others then insert into r values ('nobody can write a helper row directly', 'PASS'); end;
  select id into inv from public.medicine_helpers where patient_id = a;
  select username || '|' || status into s from public.my_helpers();
  insert into r values ('the patient sees the helper by username, waiting', case when s = 'rahim_t26|invited' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  reset role;

  -- Before accepting, the helper sees nothing; a stranger cannot accept or see the invitation.
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.medicines;
  insert into r values ('before accepting, the helper sees no medicines', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select patient_username into s from public.my_helper_invites();
  insert into r values ('the helper sees the invitation from @amina', case when s = 'amina_t26' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.accept_helper_invite(inv) into ok;
  insert into r values ('a stranger cannot accept it', case when not ok then 'PASS' else 'FAIL' end);
  select count(*) into n from public.my_helper_invites();
  insert into r values ('a stranger sees no invitation', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select public.decline_helper_invite(inv) into ok;
  insert into r values ('a stranger cannot decline it', case when not ok then 'PASS' else 'FAIL' end);
  reset role;

  -- The helper accepts: list and doses, no editing, no costs; the dose shows who recorded it.
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.accept_helper_invite(inv) into ok;
  insert into r values ('the invited person accepts', case when ok then 'PASS' else 'FAIL' end);
  select count(*) into n from public.medicines where id = ma;
  insert into r values ('the helper sees the medicine list', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  select patient_username into s from public.people_i_help();
  insert into r values ('the helper sees who they help', case when s = 'amina_t26' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  begin
    perform public.record_dose(ma, today, '08:00', 'taken');
    insert into r values ('the helper records a dose', 'PASS');
  exception when others then insert into r values ('the helper records a dose', 'FAIL ' || sqlerrm); end;
  update public.medicines set name = 'changed' where id = ma;
  delete from public.medicines where id = ma;
  select count(*) into n from public.medicine_purchases;
  insert into r values ('the helper cannot see costs', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.usernames;
  insert into r values ('the helper still sees only their own username', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  reset role;
  select count(*) into n from public.medicines where id = ma and name = 'Napa';
  insert into r values ('the helper could not change or delete the medicine', case when n = 1 then 'PASS' else 'FAIL' end);
  select patient_id::text || '|' || recorded_by::text into s from public.dose_logs where medicine_id = ma;
  insert into r values ('the dose is the patient''s, marked as recorded by the helper', case when s = a::text || '|' || h::text then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);

  -- A stranger still sees nothing.
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.medicines;
  insert into r values ('a stranger sees no medicines', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.dose_logs;
  insert into r values ('a stranger sees no doses', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.record_dose(ma, today, '08:00', 'missed');
    insert into r values ('a stranger cannot record a dose', 'FAIL accepted');
  exception when others then insert into r values ('a stranger cannot record a dose', 'PASS'); end;
  reset role;

  -- The patient removes the helper: access ends at once.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.medicine_helpers where id = inv;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.medicines;
  insert into r values ('after removal the helper sees nothing', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.record_dose(ma, today, '08:00', 'missed');
    insert into r values ('after removal the helper cannot record doses', 'FAIL accepted');
  exception when others then insert into r values ('after removal the helper cannot record doses', 'PASS'); end;
  reset role;

  -- Declining, and a helper leaving on their own.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.invite_helper('rahim_t26');
  select id into inv from public.medicine_helpers where patient_id = a;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.decline_helper_invite(inv) into ok;
  insert into r values ('the invited person can decline', case when ok then 'PASS' else 'FAIL' end);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.invite_helper('rahim_t26');
  select id into inv from public.medicine_helpers where patient_id = a;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.accept_helper_invite(inv);
  delete from public.medicine_helpers where id = inv;
  reset role;
  select count(*) into n from public.medicine_helpers where id = inv;
  insert into r values ('a helper can leave', case when n = 0 then 'PASS' else 'FAIL' end);

  set local role anon;
  begin
    perform public.invite_helper('rahim_t26');
    insert into r values ('signed-out visitors cannot invite', 'FAIL allowed');
  exception when others then insert into r values ('signed-out visitors cannot invite', 'PASS'); end;
  begin
    select count(*) into n from public.usernames;
    insert into r values ('signed-out visitors cannot read usernames', 'FAIL read ' || n);
  exception when others then insert into r values ('signed-out visitors cannot read usernames', 'PASS'); end;
  reset role;

  raise exception E'RESULTS\n%', (select string_agg(result || '  ' || step, E'\n') from r);
end;
$$;
