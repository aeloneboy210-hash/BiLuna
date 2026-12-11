-- Access tests for 0033: BiLuna Academy projects and items. Made-up accounts; everything is undone at the end.
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  ver text := (select value from private.app_settings where key = 'consent_version');
  pa uuid; pb uuid; ia uuid; d uuid; c uuid; n int; s text; ok boolean;
begin
  create temp table r (step text, result text) on commit drop;
  grant all on r to authenticated, anon;
  insert into auth.users (id, email) values (a, 'a.t33@example.com'), (b, 'b.t33@example.com');
  foreach c in array array[a, b] loop
    perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_consent(ver);
    reset role;
  end loop;

  -- A makes a project with a note, an AI note and a paper, and saves a discovery.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  pa := public.academy_save_project(null, '  Dengue   in Dhaka ', 'Why do cases rise after the monsoon?');
  select p.title into s from public.academy_projects_list() p where p.id = pa;
  insert into r values ('a person makes a project (title tidied)', case when s = 'Dengue in Dhaka' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  ia := public.academy_save_item(null, pa, 'note', 'Background', 'My first note', 'Cases peak in August.', false, null, null, null);
  perform public.academy_save_item(null, pa, 'note', 'Background', 'Possible questions', 'AI suggestion text', true, null, null, null);
  perform public.academy_save_item(null, pa, 'paper', 'Sources', 'A real paper', '', false, 'https://doi.org/10.1000/xyz', 'W123', '{"year": 2020}'::jsonb);
  d := public.academy_save_item(null, null, 'discovery', '', 'Photosynthesis', 'Plants make sugar from light.', true, 'https://en.wikipedia.org/wiki/Photosynthesis', null, null);
  select count(*) into n from public.academy_items_list(pa);
  insert into r values ('the project lists its three items', case when n = 3 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.academy_items_list(pa) i where i.by_ai;
  insert into r values ('an AI suggestion stays marked as AI', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.academy_items_list(null);
  insert into r values ('saved discoveries are listed apart', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  select p.items into n from public.academy_projects_list() p where p.id = pa;
  insert into r values ('the project count shows 3 items', case when n = 3 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.academy_save_item(null, pa, 'paper', 'Sources', 'Same paper again', '', false, null, 'W123', null);
    insert into r values ('the same paper cannot be saved twice in a project', 'FAIL');
  exception when others then insert into r values ('the same paper cannot be saved twice in a project', case when sqlerrm = 'exists' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.academy_save_item(null, pa, 'link', '', 'Bad link', '', false, 'javascript:alert(1)', null, null);
    insert into r values ('a non-https link is refused', 'FAIL');
  exception when others then insert into r values ('a non-https link is refused', case when sqlerrm = 'bad_url' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.academy_save_item(null, pa, 'secret', '', 'x', '', false, null, null, null);
    insert into r values ('an unknown kind is refused', 'FAIL');
  exception when others then insert into r values ('an unknown kind is refused', case when sqlerrm = 'bad_kind' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.academy_save_item(null, pa, 'note', '', '   ', '', false, null, null, null);
    insert into r values ('an empty title is refused', 'FAIL');
  exception when others then insert into r values ('an empty title is refused', case when sqlerrm = 'bad_title' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.academy_save_item(null, pa, 'note', '', 'Long', repeat('x', 8001), false, null, null, null);
    insert into r values ('a note over 8000 characters is refused', 'FAIL');
  exception when others then insert into r values ('a note over 8000 characters is refused', case when sqlerrm = 'bad_body' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  perform public.academy_save_item(ia, pa, 'note', 'Background', 'My first note', 'Cases peak in August and September.', false, null, null, null);
  select i.body into s from public.academy_items_list(pa) i where i.id = ia;
  insert into r values ('the owner changes their note', case when s like '%September.' then 'PASS' else 'FAIL ' || coalesce(s, 'none') end);
  begin
    perform count(*) from public.academy_items;
    insert into r values ('the items table is closed to the browser', 'FAIL');
  exception when others then insert into r values ('the items table is closed to the browser', 'PASS');
  end;
  begin
    perform count(*) from public.academy_projects;
    insert into r values ('the projects table is closed to the browser', 'FAIL');
  exception when others then insert into r values ('the projects table is closed to the browser', 'PASS');
  end;
  reset role;

  -- B cannot see, change, add to or delete A's work.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.academy_projects_list();
  insert into r values ('another person sees none of the projects', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.academy_items_list(null);
  insert into r values ('another person sees none of the discoveries', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  begin
    perform public.academy_items_list(pa);
    insert into r values ('another person cannot open the project', 'FAIL');
  exception when others then insert into r values ('another person cannot open the project', case when sqlerrm = 'not_found' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.academy_save_item(null, pa, 'note', '', 'Sneaky', '', false, null, null, null);
    insert into r values ('another person cannot add to the project', 'FAIL');
  exception when others then insert into r values ('another person cannot add to the project', case when sqlerrm = 'not_found' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.academy_save_item(ia, null, 'note', '', 'Taken', 'changed', false, null, null, null);
    insert into r values ('another person cannot change a note', 'FAIL');
  exception when others then insert into r values ('another person cannot change a note', case when sqlerrm = 'not_found' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  begin
    perform public.academy_save_project(pa, 'Taken', null);
    insert into r values ('another person cannot rename the project', 'FAIL');
  exception when others then insert into r values ('another person cannot rename the project', case when sqlerrm = 'not_found' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  ok := public.academy_delete_item(ia);
  insert into r values ('another person cannot delete a note', case when not ok then 'PASS' else 'FAIL' end);
  ok := public.academy_delete_project(pa);
  insert into r values ('another person cannot delete the project', case when not ok then 'PASS' else 'FAIL' end);
  pb := public.academy_save_project(null, 'B project', null);
  insert into r values ('another person keeps their own projects', case when pb is not null then 'PASS' else 'FAIL' end);
  reset role;

  -- Signed-out visitors get nothing.
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin
    perform public.academy_projects_list();
    insert into r values ('signed-out visitors cannot list projects', 'FAIL');
  exception when others then insert into r values ('signed-out visitors cannot list projects', 'PASS');
  end;
  reset role;

  -- A's work is still whole; deleting the project deletes its items; the 30-project limit holds.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.academy_items_list(pa);
  insert into r values ('the owner''s items are untouched', case when n = 3 then 'PASS' else 'FAIL ' || n end);
  ok := public.academy_delete_project(pa);
  insert into r values ('the owner deletes their project', case when ok then 'PASS' else 'FAIL' end);
  reset role;
  select count(*) into n from public.academy_items where project_id = pa;
  insert into r values ('its items go with it', case when n = 0 then 'PASS' else 'FAIL ' || n end);
  select count(*) into n from public.academy_items where id = d;
  insert into r values ('saved discoveries stay', case when n = 1 then 'PASS' else 'FAIL ' || n end);
  set local role authenticated;
  for i in 1..30 loop perform public.academy_save_project(null, 'P' || i, null); end loop;
  begin
    perform public.academy_save_project(null, 'One too many', null);
    insert into r values ('no more than 30 projects', 'FAIL');
  exception when others then insert into r values ('no more than 30 projects', case when sqlerrm = 'limit' then 'PASS' else 'FAIL ' || sqlerrm end);
  end;
  reset role;

  select string_agg(result || ' — ' || step, E'\n') into s from r;
  select count(*) into n from r where result <> 'PASS';
  raise exception 'RESULTS (% failed)%', n, E'\n' || s;
end;
$$;
