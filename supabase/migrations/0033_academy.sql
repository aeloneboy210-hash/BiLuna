-- BiLuna Academy (12 Dec): a person's own research projects and saved discoveries. Each project holds notes,
-- papers and links, arranged in sections. Items written by BiLuna's AI are marked as such (by_ai) so the person's
-- own writing is never confused with AI suggestions. Private: only the owner can see or change their projects;
-- the tables are reachable only through the functions below. Items with no project are "saved discoveries".

create table public.academy_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  question text check (question is null or char_length(question) between 1 and 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index academy_projects_owner_idx on public.academy_projects (owner_id, updated_at desc);

create table public.academy_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid references public.academy_projects (id) on delete cascade,
  kind text not null check (kind in ('note', 'paper', 'link', 'discovery')),
  section text not null default '' check (char_length(section) <= 80),
  title text not null check (char_length(title) between 1 and 300),
  body text not null default '' check (char_length(body) <= 8000),
  by_ai boolean not null default false,
  url text check (url is null or (url ~ '^https://[^\s]+$' and char_length(url) <= 1000)),
  source_id text check (source_id is null or source_id ~ '^W[0-9]{1,12}$'),
  meta jsonb check (meta is null or (jsonb_typeof(meta) = 'object' and char_length(meta::text) <= 8000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index academy_items_owner_idx on public.academy_items (owner_id, project_id, created_at);
create unique index academy_items_paper_idx on public.academy_items (owner_id, coalesce(project_id, '00000000-0000-0000-0000-000000000000'::uuid), source_id)
  where source_id is not null;

alter table public.academy_projects enable row level security;
alter table public.academy_items enable row level security;
revoke all on public.academy_projects from anon, authenticated;
revoke all on public.academy_items from anon, authenticated;

create or replace function private.academy_me()
  returns uuid language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null or not coalesce((select private.i_use_patient_side()), false) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  return me;
end;
$$;
revoke all on function private.academy_me() from public;
grant execute on function private.academy_me() to authenticated;

create or replace function private.academy_clean(t text) returns text
  language sql immutable set search_path = ''
as $$ select regexp_replace(btrim(coalesce(t, '')), '[ \t]+', ' ', 'g') $$;

-- The person's projects, newest change first, with how many items each holds.
create or replace function public.academy_projects_list()
  returns table (id uuid, title text, question text, items int, updated_at timestamptz)
  language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := private.academy_me();
begin
  return query
    select p.id, p.title, p.question,
      (select count(*)::int from public.academy_items i where i.project_id = p.id),
      p.updated_at
    from public.academy_projects p where p.owner_id = me
    order by p.updated_at desc;
end;
$$;

-- New project (p_id null) or a change. Errors: not_allowed, bad_title, bad_question, limit (30), not_found.
create or replace function public.academy_save_project(p_id uuid, p_title text, p_question text)
  returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.academy_me();
  t text := private.academy_clean(p_title);
  q text := nullif(btrim(coalesce(p_question, '')), '');
  out_id uuid;
begin
  if char_length(t) not between 1 and 120 then raise exception 'bad_title' using errcode = 'P0001'; end if;
  if q is not null and char_length(q) > 600 then raise exception 'bad_question' using errcode = 'P0001'; end if;
  if p_id is null then
    if (select count(*) from public.academy_projects p where p.owner_id = me) >= 30 then
      raise exception 'limit' using errcode = 'P0001';
    end if;
    insert into public.academy_projects (owner_id, title, question) values (me, t, q) returning id into out_id;
  else
    update public.academy_projects p set title = t, question = q, updated_at = now()
      where p.id = p_id and p.owner_id = me returning p.id into out_id;
    if out_id is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  end if;
  return out_id;
end;
$$;

create or replace function public.academy_delete_project(p_id uuid)
  returns boolean language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.academy_me(); n int;
begin
  delete from public.academy_projects p where p.id = p_id and p.owner_id = me;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- The items of one of the person's projects, or their saved discoveries when p_project is null.
create or replace function public.academy_items_list(p_project uuid)
  returns table (id uuid, project_id uuid, kind text, section text, title text, body text, by_ai boolean,
                 url text, source_id text, meta jsonb, created_at timestamptz, updated_at timestamptz)
  language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := private.academy_me();
begin
  if p_project is not null and not exists (select 1 from public.academy_projects p where p.id = p_project and p.owner_id = me) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  return query
    select i.id, i.project_id, i.kind, i.section, i.title, i.body, i.by_ai, i.url, i.source_id, i.meta, i.created_at, i.updated_at
    from public.academy_items i
    where i.owner_id = me and i.project_id is not distinct from p_project
    order by i.section, i.created_at;
end;
$$;

-- Add an item (p_id null) or change one. Moving an item to another of the person's projects is allowed.
-- Errors: not_allowed, not_found, bad_kind, bad_title, bad_body, bad_section, bad_url, bad_meta, limit, exists.
create or replace function public.academy_save_item(p_id uuid, p_project uuid, p_kind text, p_section text, p_title text,
                                                    p_body text, p_by_ai boolean, p_url text, p_source_id text, p_meta jsonb)
  returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.academy_me();
  s text := private.academy_clean(p_section);
  t text := private.academy_clean(p_title);
  b text := btrim(coalesce(p_body, ''));
  u text := nullif(btrim(coalesce(p_url, '')), '');
  most int := 300;
  out_id uuid;
begin
  if p_project is null then most := 200; end if;
  if p_project is not null and not exists (select 1 from public.academy_projects p where p.id = p_project and p.owner_id = me) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if p_kind is null or p_kind not in ('note', 'paper', 'link', 'discovery') then raise exception 'bad_kind' using errcode = 'P0001'; end if;
  if char_length(t) not between 1 and 300 then raise exception 'bad_title' using errcode = 'P0001'; end if;
  if char_length(b) > 8000 then raise exception 'bad_body' using errcode = 'P0001'; end if;
  if char_length(s) > 80 then raise exception 'bad_section' using errcode = 'P0001'; end if;
  if u is not null and (u !~ '^https://[^\s]+$' or char_length(u) > 1000) then raise exception 'bad_url' using errcode = 'P0001'; end if;
  if p_source_id is not null and p_source_id !~ '^W[0-9]{1,12}$' then raise exception 'bad_meta' using errcode = 'P0001'; end if;
  if p_meta is not null and (jsonb_typeof(p_meta) <> 'object' or char_length(p_meta::text) > 8000) then
    raise exception 'bad_meta' using errcode = 'P0001';
  end if;
  begin
    if p_id is null then
      if (select count(*) from public.academy_items i where i.owner_id = me and i.project_id is not distinct from p_project) >= most then
        raise exception 'limit' using errcode = 'P0001';
      end if;
      insert into public.academy_items (owner_id, project_id, kind, section, title, body, by_ai, url, source_id, meta)
      values (me, p_project, p_kind, s, t, b, coalesce(p_by_ai, false), u, p_source_id, p_meta)
      returning id into out_id;
    else
      update public.academy_items i
        set project_id = p_project, kind = p_kind, section = s, title = t, body = b, by_ai = coalesce(p_by_ai, false),
            url = u, source_id = p_source_id, meta = p_meta, updated_at = now()
        where i.id = p_id and i.owner_id = me
        returning i.id into out_id;
      if out_id is null then raise exception 'not_found' using errcode = 'P0001'; end if;
    end if;
  exception when unique_violation then
    raise exception 'exists' using errcode = 'P0001';
  end;
  if p_project is not null then
    update public.academy_projects p set updated_at = now() where p.id = p_project;
  end if;
  return out_id;
end;
$$;

create or replace function public.academy_delete_item(p_id uuid)
  returns boolean language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.academy_me(); n int;
begin
  delete from public.academy_items i where i.id = p_id and i.owner_id = me;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.academy_projects_list() from public, anon;
revoke all on function public.academy_save_project(uuid, text, text) from public, anon;
revoke all on function public.academy_delete_project(uuid) from public, anon;
revoke all on function public.academy_items_list(uuid) from public, anon;
revoke all on function public.academy_save_item(uuid, uuid, text, text, text, text, boolean, text, text, jsonb) from public, anon;
revoke all on function public.academy_delete_item(uuid) from public, anon;
grant execute on function public.academy_projects_list() to authenticated;
grant execute on function public.academy_save_project(uuid, text, text) to authenticated;
grant execute on function public.academy_delete_project(uuid) to authenticated;
grant execute on function public.academy_items_list(uuid) to authenticated;
grant execute on function public.academy_save_item(uuid, uuid, text, text, text, text, boolean, text, text, jsonb) to authenticated;
grant execute on function public.academy_delete_item(uuid) to authenticated;
