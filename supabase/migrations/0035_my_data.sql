-- Security (12 Dec): "My data & privacy". A person can see what BiLuna keeps about them and download all of it.
-- Both functions read only the caller's own rows.

-- How much of each kind of information BiLuna keeps for this person.
create or replace function public.my_data_summary()
  returns table (kind text, n int)
  language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  return query values
    ('chats'::text, (select count(*)::int from public.conversations c where c.patient_id = me)),
    ('messages', (select count(*)::int from public.messages m join public.conversations c on c.id = m.conversation_id where c.patient_id = me)),
    ('health_profile', (select count(*)::int from public.health_profiles p where p.patient_id = me)),
    ('summaries', (select count(*)::int from public.consult_summaries s where s.patient_id = me)),
    ('active_shares', (select count(*)::int from public.summary_shares s where s.patient_id = me and s.revoked_at is null)),
    ('medicines', (select count(*)::int from public.medicines m where m.patient_id = me)),
    ('dose_records', (select count(*)::int from public.dose_logs d where d.patient_id = me)),
    ('purchases', (select count(*)::int from public.medicine_purchases p where p.patient_id = me)),
    ('helpers', (select count(*)::int from public.medicine_helpers h where h.patient_id = me)),
    ('pharmacist_questions', (select count(*)::int from public.pharmacist_questions q where q.patient_id = me)),
    ('pharmacy_requests', (select count(*)::int from public.pharmacy_requests r where r.patient_id = me)),
    ('research_projects', (select count(*)::int from public.academy_projects p where p.owner_id = me)),
    ('research_items', (select count(*)::int from public.academy_items i where i.owner_id = me)),
    ('history_entries', (select count(*)::int from private.audit_log a where a.subject = me));
end;
$$;

-- Everything BiLuna keeps for this person, as one JSON document.
create or replace function public.my_data_export()
  returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  return jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('id', p.id, 'name', p.display_name, 'role', p.role, 'created_at', p.created_at,
                                          'consented_at', p.consented_at, 'consent_version', p.consent_version)
                from public.profiles p where p.id = me),
    'username', (select u.username from public.usernames u where u.id = me),
    'health_profile', (select to_jsonb(h) - 'patient_id' from public.health_profiles h where h.patient_id = me),
    'chats', coalesce((select jsonb_agg(jsonb_build_object('title', c.title, 'created_at', c.created_at, 'messages',
                  coalesce((select jsonb_agg(jsonb_build_object('author', m.author, 'body', m.body, 'lang', m.lang, 'at', m.created_at) order by m.created_at)
                            from public.messages m where m.conversation_id = c.id), '[]'::jsonb)) order by c.created_at)
                from public.conversations c where c.patient_id = me), '[]'::jsonb),
    'doctor_summaries', coalesce((select jsonb_agg(to_jsonb(s) - 'patient_id' order by s.created_at) from public.consult_summaries s where s.patient_id = me), '[]'::jsonb),
    'shares', coalesce((select jsonb_agg(to_jsonb(s) - 'patient_id' order by s.shared_at) from public.summary_shares s where s.patient_id = me), '[]'::jsonb),
    'doctor_messages', coalesce((select jsonb_agg(to_jsonb(s) - 'patient_id' order by s.created_at) from public.share_messages s where s.patient_id = me), '[]'::jsonb),
    'medicines', coalesce((select jsonb_agg(to_jsonb(m) - 'patient_id' order by m.created_at) from public.medicines m where m.patient_id = me), '[]'::jsonb),
    'dose_records', coalesce((select jsonb_agg(to_jsonb(d) - 'patient_id' order by d.day, d.slot) from public.dose_logs d where d.patient_id = me), '[]'::jsonb),
    'purchases', coalesce((select jsonb_agg(to_jsonb(p) - 'patient_id' order by p.bought_on) from public.medicine_purchases p where p.patient_id = me), '[]'::jsonb),
    'family_helpers', coalesce((select jsonb_agg(jsonb_build_object('status', h.status, 'invited_at', h.created_at, 'accepted_at', h.accepted_at,
                  'helper', (select u.username from public.usernames u where u.id = h.helper_id)) order by h.created_at)
                from public.medicine_helpers h where h.patient_id = me), '[]'::jsonb),
    'pharmacist_questions', coalesce((select jsonb_agg(jsonb_build_object('question', q.question, 'medicines', q.medicines, 'status', q.status,
                  'asked_at', q.created_at, 'messages', coalesce((select jsonb_agg(jsonb_build_object('from_pharmacist', m.from_pharmacist, 'body', m.body, 'at', m.created_at) order by m.created_at)
                    from public.pharmacist_messages m where m.question_id = q.id), '[]'::jsonb)) order by q.created_at)
                from public.pharmacist_questions q where q.patient_id = me), '[]'::jsonb),
    'pharmacy_requests', coalesce((select jsonb_agg(jsonb_build_object('pharmacy', (select ph.name from public.pharmacies ph where ph.id = r.pharmacy_id),
                  'code', r.code, 'note', r.note, 'status', r.status, 'sent_at', r.created_at,
                  'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'amount', i.amount, 'answer', i.answer, 'price', i.price) order by i.position)
                    from public.pharmacy_request_items i where i.request_id = r.id), '[]'::jsonb)) order by r.created_at)
                from public.pharmacy_requests r where r.patient_id = me), '[]'::jsonb),
    'research_projects', coalesce((select jsonb_agg(jsonb_build_object('title', p.title, 'question', p.question, 'created_at', p.created_at,
                  'items', coalesce((select jsonb_agg(to_jsonb(i) - 'owner_id' - 'project_id' order by i.created_at) from public.academy_items i where i.project_id = p.id), '[]'::jsonb)) order by p.created_at)
                from public.academy_projects p where p.owner_id = me), '[]'::jsonb),
    'saved_discoveries', coalesce((select jsonb_agg(to_jsonb(i) - 'owner_id' - 'project_id' order by i.created_at)
                from public.academy_items i where i.owner_id = me and i.project_id is null), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(jsonb_build_object('at', a.at, 'action', a.action, 'by', a.actor_role, 'by_me', a.actor = me) order by a.at)
                from private.audit_log a where a.subject = me), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.my_data_summary() from public, anon;
revoke all on function public.my_data_export() from public, anon;
grant execute on function public.my_data_summary() to authenticated;
grant execute on function public.my_data_export() to authenticated;
