-- Security (12 Dec): where am I signed in? A person sees their own sign-ins (device, rough place, last active,
-- whether two-step sign-in was used) and can end one. Ending a sign-in stops it from renewing; it closes within the
-- hour at the latest. Only the person's own sessions are listed, and only part of the network address is shown.

create or replace function public.my_sessions()
  returns table (id uuid, signed_in_at timestamptz, last_active timestamptz, device text, network text, two_step boolean, current boolean)
  language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  return query
    select s.id, s.created_at,
      coalesce(s.refreshed_at at time zone 'UTC', s.updated_at, s.created_at) as last_active,
      left(coalesce(s.user_agent, ''), 300),
      case
        when s.ip is null then null
        when family(s.ip) = 4 then regexp_replace(host(s.ip), '\.[0-9]+\.[0-9]+$', '.x.x')
        else regexp_replace(host(s.ip), '^(([0-9a-f]*:){2}).*$', '\1…')
      end,
      s.aal::text = 'aal2',
      s.id::text = coalesce((select auth.jwt()) ->> 'session_id', '')
    from auth.sessions s
    where s.user_id = me and (s.not_after is null or s.not_after > now())
    order by 3 desc
    limit 20;
end;
$$;

-- Ends one of the person's own sign-ins (never the one they are using: that is "Sign out").
create or replace function public.end_my_session(p_id uuid)
  returns boolean language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); n int;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if p_id::text = coalesce((select auth.jwt()) ->> 'session_id', '') then return false; end if;
  delete from auth.sessions s where s.id = p_id and s.user_id = me;
  get diagnostics n = row_count;
  if n > 0 then perform private.audit('signed_out_device', 'patient', me, 'session', null, null); end if;
  return n > 0;
end;
$$;

revoke all on function public.my_sessions() from public, anon;
revoke all on function public.end_my_session(uuid) from public, anon;
grant execute on function public.my_sessions() to authenticated;
grant execute on function public.end_my_session(uuid) to authenticated;
