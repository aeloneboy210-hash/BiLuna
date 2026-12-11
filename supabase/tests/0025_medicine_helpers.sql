-- Access tests for 0025_medicine_helpers. Made-up accounts only; the block always ends with an error listing the
-- results, so everything is undone. Every line should say PASS.
do $$
declare
  a uuid := gen_random_uuid();   -- patient
  h uuid := gen_random_uuid();   -- helper (invited)
  x uuid := gen_random_uuid();   -- stranger
  ver text := (select value from private.app_settings where key = 'consent_version');
  today date := (now() at time zone 'Asia/Dhaka')::date;
  ma uuid; inv uuid; c uuid; n int; s text; ok boolean;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  insert into auth.users (id, email) values (a, 'a.t25@example.com'), (h, 'H.T25@example.com'), (x, 'x.t25@example.com');
  foreach c in array array[a, h, x] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    reset role;
  end loop;

  -- The patient adds a medicine and a purchase, and invites the helper.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.medicines (name, times) values ('Napa', array['08:00']) returning id into ma;
  insert into public.medicine_purchases (item, bought_on, price) values ('Napa', today, 10);
  insert into public.medicine_helpers (helper_email) values ('  h.t25@EXAMPLE.com ') returning id into inv;
  select helper_email || '|' || status into s from public.medicine_helpers where id = inv;
  insert into r values ('an invite is stored tidy and waiting', case when s = 'h.t25@example.com|invited' then 'PASS' else 'FAIL ' || s end);
  begin
    insert into public.medicine_helpers (helper_email) values ('a.t25@example.com');
    insert into r values ('you cannot invite yourself', 'FAIL accepted');
  exception when others then insert into r values ('you cannot invite yourself', 'PASS'); end;
  begin
    insert into public.medicine_helpers (helper_email) values ('one@example.com'), ('two@example.com'), ('three@example.com');
    insert into r values ('at most 3 helpers', 'FAIL accepted');
  exception when others then insert into r values ('at most 3 helpers', case when sqlerrm = 'helper_limit' then 'PASS' else 'FAIL ' || sqlerrm end); end;
  reset role;

  -- Before accepting, the helper sees nothing; a stranger cannot accept.
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.medicines;
  insert into r values ('before accepting, the helper sees no medicines', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.my_helper_invites();
  insert into r values ('the helper sees the invitation', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.accept_helper_invite(inv) into ok;
  insert into r values ('a stranger cannot accept someone else''s invitation', case when not ok then 'PASS' else 'FAIL' end);
  select count(*) into n from public.my_helper_invites();
  insert into r values ('a stranger sees no invitation', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  reset role;

  -- The helper accepts: sees the list, records a dose, cannot change medicines or see costs.
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.accept_helper_invite(inv) into ok;
  insert into r values ('the invited person accepts', case when ok then 'PASS' else 'FAIL' end);
  select count(*) into n from public.medicines where id = ma;
  insert into r values ('the helper sees the medicine list', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.people_i_help();
  insert into r values ('the helper sees who they help', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.record_dose(ma, today, '08:00', 'taken');
    insert into r values ('the helper records a dose', 'PASS');
  exception when others then insert into r values ('the helper records a dose', 'FAIL ' || sqlerrm); end;
  update public.medicines set name = 'changed' where id = ma;
  delete from public.medicines where id = ma;
  select count(*) into n from public.medicine_purchases;
  insert into r values ('the helper cannot see the patient''s costs', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  begin
    insert into public.medicines (name) values ('x');
    select count(*) into n from public.medicines where patient_id = a;
    insert into r values ('the helper cannot add medicines to the patient''s list', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  exception when others then insert into r values ('the helper cannot add medicines to the patient''s list', 'PASS'); end;
  reset role;
  select count(*) into n from public.medicines where id = ma and name = 'Napa';
  insert into r values ('the helper could not change or delete the medicine', case when n = 1 then 'PASS' else 'FAIL' end);
  select patient_id::text || '|' || recorded_by::text into s from public.dose_logs where medicine_id = ma;
  insert into r values ('the dose belongs to the patient and shows the helper recorded it', case when s = a::text || '|' || h::text then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);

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

  -- A helper can leave on their own.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.medicine_helpers (helper_email) values ('h.t25@example.com') returning id into inv;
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
    select count(*) into n from public.medicine_helpers;
    insert into r values ('signed-out visitors cannot read helpers', 'FAIL read ' || n);
  exception when others then insert into r values ('signed-out visitors cannot read helpers', 'PASS'); end;
  reset role;

  raise exception E'RESULTS\n%', (select string_agg(result || '  ' || step, E'\n') from r);
end;
$$;
