-- Applied when the conversation screens go live (after 0018). Notes written in the old box since 0018 are copied
-- into their conversation, then the old box is closed for writing. It stays readable for history.
alter table public.share_messages disable trigger share_messages_fill;
alter table public.share_messages disable trigger share_messages_log;
insert into public.share_messages (summary_id, patient_id, doctor_id, sender, body, created_at)
select r.summary_id, r.patient_id, r.doctor_id, 'doctor', left(btrim(r.body), 1000), r.updated_at
from public.summary_reviews r
where r.doctor_id is not null and char_length(btrim(r.body)) > 0
  and not exists (
    select 1 from public.share_messages m
    where m.summary_id = r.summary_id and m.doctor_id = r.doctor_id and m.sender = 'doctor'
      and m.body = left(btrim(r.body), 1000)
  );
alter table public.share_messages enable trigger share_messages_fill;
alter table public.share_messages enable trigger share_messages_log;
revoke insert, update on public.summary_reviews from authenticated;
