-- Doctors can use BiLuna for their own health too.
-- A doctor account (waiting, approved or not approved) gets the patient side for its OWN data only:
-- its own chats, health profile, summaries, shares and access history, exactly like a patient.
-- Nothing here lets anyone see another person's data. The doctor side (reading what patients shared)
-- still needs the owner's approval, and a doctor can never share a summary with themselves.

create or replace function private.i_use_patient_side()
  returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select public.my_role()) in ('patient', 'doctor'), false);
$$;
revoke all on function private.i_use_patient_side() from public;
grant execute on function private.i_use_patient_side() to authenticated;

-- Own-data rules: "patients only" becomes "patient side" (patients and doctors), still own rows only.
alter policy "Patients log their own AI events" on public.ai_events
  with check (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));
alter policy "Patients read their own AI events" on public.ai_events
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

alter policy "Patients manage their own summaries" on public.consult_summaries
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()))
  with check (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

alter policy "Patients delete their own conversations" on public.conversations
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));
alter policy "Patients read their own conversations" on public.conversations
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));
alter policy "Patients start their own conversations" on public.conversations
  with check (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

alter policy "Patients read their own daily usage" on public.daily_usage
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

alter policy "Patients change their own health profile" on public.health_profiles
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()))
  with check (patient_id = (select auth.uid()));
alter policy "Patients create their own health profile" on public.health_profiles
  with check (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));
alter policy "Patients delete their own health profile" on public.health_profiles
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));
alter policy "Patients read their own health profile" on public.health_profiles
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

alter policy "Patients change their own feedback" on public.message_feedback
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()))
  with check (patient_id = (select auth.uid()));
alter policy "Patients rate BiLuna replies in their own chats" on public.message_feedback
  with check (
    patient_id = (select auth.uid()) and (select private.i_use_patient_side())
    and exists (
      select 1 from public.messages m join public.conversations c on c.id = m.conversation_id
      where m.id = message_feedback.message_id and m.author = 'biluna' and c.patient_id = (select auth.uid())
    )
  );
alter policy "Patients read their own feedback" on public.message_feedback
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

alter policy "Patients add messages to their own conversations" on public.messages
  with check (
    (select private.i_use_patient_side())
    and exists (select 1 from public.conversations c where c.id = messages.conversation_id and c.patient_id = (select auth.uid()))
  );
alter policy "Patients read messages in their own conversations" on public.messages
  using (
    (select private.i_use_patient_side())
    and exists (select 1 from public.conversations c where c.id = messages.conversation_id and c.patient_id = (select auth.uid()))
  );

alter policy "Patients read the history of their own summaries" on public.share_events
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

alter policy "Patients read notes on their own summaries" on public.summary_reviews
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

alter policy "Patients read their own shares" on public.summary_shares
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));
alter policy "Patients stop their own shares" on public.summary_shares
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()) and revoked_at is null)
  with check (patient_id = (select auth.uid()) and revoked_at is not null);
-- Sharing: same as before, plus never with yourself.
alter policy "Patients share their own summaries with a doctor" on public.summary_shares
  with check (
    patient_id = (select auth.uid()) and (select private.i_use_patient_side())
    and doctor_id <> (select auth.uid())
    and revoked_at is null
    and private.owns_summary(summary_id)
    and exists (select 1 from public.profiles p where p.id = summary_shares.doctor_id and p.role = 'doctor')
    and private.is_demo_account(doctor_id) = (select private.i_am_demo())
    and private.approved_doctor(doctor_id)
  );

-- Choosing a doctor to share with: approved doctors, never yourself.
alter policy "Patients see doctors to share with" on public.profiles
  using (
    role = 'doctor' and (select private.i_use_patient_side()) and id <> (select auth.uid())
    and is_demo = (select private.i_am_demo()) and private.approved_doctor(id)
  );
alter policy "Patients read approved doctors on their side" on public.doctor_details
  using (
    status = 'approved' and (select private.i_use_patient_side()) and doctor_id <> (select auth.uid())
    and private.is_demo_account(doctor_id) = (select private.i_am_demo())
  );

-- "Only checked doctors" now guards only the doctor side: a doctor still waiting (or not approved)
-- keeps full use of their OWN patient-side rows, but nothing shared by anyone else.
alter policy "Only checked doctors" on public.consult_summaries
  using ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()) or patient_id = (select auth.uid()))
  with check ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()) or patient_id = (select auth.uid()));
alter policy "Only checked doctors" on public.summary_shares
  using ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()) or patient_id = (select auth.uid()))
  with check ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()) or patient_id = (select auth.uid()));
alter policy "Only checked doctors" on public.summary_reviews
  using ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()) or patient_id = (select auth.uid()))
  with check ((select public.my_role()) <> 'doctor' or (select private.i_am_approved_doctor()) or patient_id = (select auth.uid()));

-- A patient who already uses BiLuna may now join as a doctor and keep their own chats.
create or replace function public.apply_as_doctor(p_specialty text, p_bmdc text, p_workplace text, p_languages text[])
  returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  my_role public.app_role;
  current_status text;
  bmdc text := upper(regexp_replace(btrim(coalesce(p_bmdc, '')), '\s+', '', 'g'));
  place text := btrim(coalesce(p_workplace, ''));
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if private.i_am_demo() then raise exception 'demo_account' using errcode = 'P0001'; end if;
  select role into my_role from public.profiles where id = me;
  select status into current_status from public.doctor_details where doctor_id = me;

  if my_role = 'patient' then
    if current_status is not null then raise exception 'already_applied' using errcode = 'P0001'; end if;
  elsif my_role = 'doctor' then
    if current_status is distinct from 'rejected' then raise exception 'already_applied' using errcode = 'P0001'; end if;
  else
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  if p_specialty is null or p_specialty !~ '^[a-z_]{2,30}$' then raise exception 'bad_specialty' using errcode = 'P0001'; end if;
  if bmdc !~ '^[A-Z]{0,4}-?[0-9]{1,7}$' then raise exception 'bad_bmdc' using errcode = 'P0001'; end if;
  if char_length(place) not between 2 and 120 then raise exception 'bad_workplace' using errcode = 'P0001'; end if;
  if p_languages is null or cardinality(p_languages) not between 1 and 2 or not (p_languages <@ array['en', 'bn']) then
    raise exception 'bad_languages' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.doctor_details d where d.bmdc_number = bmdc and d.status <> 'rejected' and d.doctor_id <> me) then
    raise exception 'bmdc_taken' using errcode = 'P0001';
  end if;

  insert into public.doctor_details (doctor_id, specialty, bmdc_number, workplace, languages, status, submitted_at, reviewed_at, review_reason)
  values (me, p_specialty, bmdc, place, p_languages, 'pending', now(), null, null)
  on conflict (doctor_id) do update
    set specialty = excluded.specialty, bmdc_number = excluded.bmdc_number, workplace = excluded.workplace,
        languages = excluded.languages, status = 'pending', submitted_at = now(), reviewed_at = null, review_reason = null;
  update public.profiles set role = 'doctor' where id = me;
end;
$$;
