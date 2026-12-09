-- Doctor–patient conversation under a shared summary (replaces the single note box).
-- One conversation per summary and doctor. Both sides write only while the summary is shared with that doctor;
-- the doctor must be approved. When sharing stops, the doctor sees nothing; the patient keeps the conversation.
-- Messages cannot be edited or deleted by anyone through the app; they go when the account is deleted.

create table public.share_messages (
  id bigint generated always as identity primary key,
  summary_id uuid not null references public.consult_summaries (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  doctor_id uuid not null references public.profiles (id) on delete cascade,
  sender text not null check (sender in ('patient', 'doctor')),
  body text not null check (char_length(body) between 1 and 1000 and body = btrim(body)),
  created_at timestamptz not null default now()
);
create index share_messages_thread_idx on public.share_messages (summary_id, doctor_id, created_at);
create index share_messages_doctor_idx on public.share_messages (doctor_id, created_at desc);
create index share_messages_patient_idx on public.share_messages (patient_id, created_at desc);

alter table public.share_messages enable row level security;
revoke all on public.share_messages from anon, authenticated;
grant select, insert (summary_id, doctor_id, body) on public.share_messages to authenticated;

-- Is this summary shared right now with this doctor?
create or replace function private.share_is_live(sid uuid, did uuid)
  returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.summary_shares s where s.summary_id = sid and s.doctor_id = did and s.revoked_at is null);
$$;
revoke all on function private.share_is_live(uuid, uuid) from public, anon;
grant execute on function private.share_is_live(uuid, uuid) to authenticated;

create policy "Patients read conversations about their own summaries"
  on public.share_messages for select to authenticated
  using (patient_id = (select auth.uid()) and (select private.i_use_patient_side()));

create policy "Checked doctors read conversations while shared with them"
  on public.share_messages for select to authenticated
  using (
    doctor_id = (select auth.uid()) and (select public.my_role()) = 'doctor'
    and (select private.i_am_approved_doctor()) and private.share_is_live(summary_id, doctor_id)
  );

create policy "Patients write while their summary is shared"
  on public.share_messages for insert to authenticated
  with check (
    sender = 'patient' and patient_id = (select auth.uid()) and (select private.i_use_patient_side())
    and private.share_is_live(summary_id, doctor_id)
  );

create policy "Checked doctors write while a summary is shared with them"
  on public.share_messages for insert to authenticated
  with check (
    sender = 'doctor' and doctor_id = (select auth.uid()) and (select public.my_role()) = 'doctor'
    and (select private.i_am_approved_doctor()) and private.share_is_live(summary_id, doctor_id)
  );

-- The database, not the app, decides who is writing, whose summary it is, and the daily limit.
create or replace function private.fill_share_message()
  returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  owner uuid;
  sent_today int;
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  new.body := btrim(coalesce(new.body, ''));
  if char_length(new.body) = 0 then raise exception 'empty_message' using errcode = 'P0001'; end if;
  if char_length(new.body) > 1000 then raise exception 'message_too_long' using errcode = 'P0001'; end if;
  select patient_id into owner from public.consult_summaries where id = new.summary_id;
  if owner is null then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  new.patient_id := owner;
  if me = owner then
    new.sender := 'patient';
  elsif me = new.doctor_id then
    new.sender := 'doctor';
  else
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  new.created_at := now();
  select count(*) into sent_today from public.share_messages m
    where (case when m.sender = 'patient' then m.patient_id else m.doctor_id end) = me and m.created_at > now() - interval '24 hours';
  if sent_today >= 200 then raise exception 'message_limit' using errcode = 'P0001'; end if;
  return new;
end;
$$;
revoke all on function private.fill_share_message() from public, anon, authenticated;
create trigger share_messages_fill before insert on public.share_messages
  for each row execute function private.fill_share_message();

-- History: "Dr X replied" once per conversation, at the doctor's first message.
create or replace function private.log_first_reply()
  returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.sender = 'doctor' and not exists (
    select 1 from public.share_messages m
    where m.summary_id = new.summary_id and m.doctor_id = new.doctor_id and m.sender = 'doctor' and m.id <> new.id
  ) then
    insert into public.share_events (summary_id, patient_id, doctor_id, kind) values (new.summary_id, new.patient_id, new.doctor_id, 'noted');
  end if;
  return null;
end;
$$;
revoke all on function private.log_first_reply() from public, anon, authenticated;
create trigger share_messages_log after insert on public.share_messages
  for each row execute function private.log_first_reply();

-- Old single notes become the first doctor message of their conversation (their 'noted' history already exists).
alter table public.share_messages disable trigger share_messages_fill;
alter table public.share_messages disable trigger share_messages_log;
insert into public.share_messages (summary_id, patient_id, doctor_id, sender, body, created_at)
select r.summary_id, r.patient_id, r.doctor_id, 'doctor', left(btrim(r.body), 1000), r.updated_at
from public.summary_reviews r
where r.doctor_id is not null and char_length(btrim(r.body)) > 0;
alter table public.share_messages enable trigger share_messages_fill;
alter table public.share_messages enable trigger share_messages_log;

-- The old note box is closed in 0019, applied together with the screens that use this conversation, so the live
-- site keeps working in between.
