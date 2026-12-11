-- Access tests for 0022_medicines. Made-up accounts only. The block always ends with an error that lists the
-- results, so every change it made is undone, even when run through a tool that commits. Every line should say PASS.
do $$
declare
  a uuid := gen_random_uuid();   -- patient A
  b uuid := gen_random_uuid();   -- patient B
  ver text := (select value from private.app_settings where key = 'consent_version');
  today date := (now() at time zone 'Asia/Dhaka')::date;
  ma uuid; mb uuid; c uuid; n int; s text; q timestamptz; i int;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  insert into auth.users (id, email) values (a, 'a.t22@example.com'), (b, 'b.t22@example.com');
  foreach c in array array[a, b] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    reset role;
  end loop;

  -- A adds a medicine, trying to file it under B.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.medicines (name, ingredient, times, quantity) values ('  Napa  ', 'paracetamol', array['20:00', '08:00', '08:00'], 20)
      returning id into ma;
    select name || '|' || array_to_string(times, ',') || '|' || (quantity_at is not null)::text into s from public.medicines where id = ma;
    insert into r values ('A adds a medicine; name trimmed, times sorted and unique, quantity dated',
      case when s = 'Napa|08:00,20:00|true' then 'PASS' else 'FAIL ' || s end);
  exception when others then insert into r values ('A adds a medicine', 'FAIL ' || sqlerrm); end;
  begin
    insert into public.medicines (name, times) values ('Bad time', array['25:00']);
    insert into r values ('a bad time is refused', 'FAIL accepted');
  exception when others then insert into r values ('a bad time is refused', 'PASS'); end;
  begin
    perform public.record_dose(ma, today, '08:00', 'taken');
    perform public.record_dose(ma, today, '08:00', 'missed');
    select count(*), max(status) into n, s from public.dose_logs where medicine_id = ma;
    insert into r values ('A records a dose and changes it (one row)', case when n = 1 and s = 'missed' then 'PASS' else 'FAIL ' || n || s end);
  exception when others then insert into r values ('A records a dose', 'FAIL ' || sqlerrm); end;
  begin
    perform public.record_dose(ma, today + 1, '08:00', 'taken');
    insert into r values ('a future dose is refused', 'FAIL accepted');
  exception when others then insert into r values ('a future dose is refused', 'PASS'); end;
  begin
    perform public.record_dose(ma, today, '08:00', 'eaten');
    insert into r values ('an unknown dose status is refused', 'FAIL accepted');
  exception when others then insert into r values ('an unknown dose status is refused', 'PASS'); end;
  select quantity_at into q from public.medicines where id = ma;
  update public.medicines set instructions = '1+0+1 after meal' where id = ma;
  select count(*) into n from public.medicines where id = ma and quantity_at = q;
  insert into r values ('editing instructions keeps the quantity date', case when n = 1 then 'PASS' else 'FAIL' end);
  reset role;

  select patient_id::text into s from public.medicines where id = ma;
  insert into r values ('the row belongs to A, whoever the app says', case when s = a::text then 'PASS' else 'FAIL' end);

  -- B cannot see, change, delete or record doses on A's medicine.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.medicines;
  insert into r values ('B sees none of A''s medicines', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.dose_logs;
  insert into r values ('B sees none of A''s doses', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  update public.medicines set name = 'hacked' where id = ma;
  delete from public.medicines where id = ma;
  begin
    perform public.record_dose(ma, today, '20:00', 'taken');
    insert into r values ('B cannot record a dose on A''s medicine', 'FAIL accepted');
  exception when others then insert into r values ('B cannot record a dose on A''s medicine', 'PASS'); end;
  begin
    for i in 1..31 loop insert into public.medicines (name) values ('M' || i); end loop;
    insert into r values ('a 31st medicine is refused', 'FAIL accepted');
  exception when others then insert into r values ('a 31st medicine is refused', case when sqlerrm = 'medicine_limit' then 'PASS' else 'FAIL ' || sqlerrm end); end;
  reset role;
  select count(*) into n from public.medicines where id = ma and name = 'Napa';
  insert into r values ('B could not change or delete A''s medicine', case when n = 1 then 'PASS' else 'FAIL' end);

  -- Signed-out visitors see nothing.
  set local role anon;
  begin
    select count(*) into n from public.medicines;
    insert into r values ('signed-out visitors cannot read medicines', 'FAIL read ' || n);
  exception when others then insert into r values ('signed-out visitors cannot read medicines', 'PASS'); end;
  reset role;

  -- Deleting A's medicine removes its doses.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.medicines where id = ma;
  reset role;
  select count(*) into n from public.dose_logs where medicine_id = ma;
  insert into r values ('deleting a medicine deletes its doses', case when n = 0 then 'PASS' else 'FAIL' end);

  raise exception E'RESULTS\n%', (select string_agg(result || '  ' || step, E'\n') from r);
end;
$$;
