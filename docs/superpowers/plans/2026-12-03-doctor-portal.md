# Healthcare Professional Portal (approved by the owner 2 Dec)

Four steps, each on a test link before it goes live.

1. **Doctors join, the owner approves** (this step). Sign-up has "I'm a patient" / "I'm a healthcare professional".
   A professional signs up, agrees to the terms, then sends specialty, BMDC number, workplace and languages
   (`/join/doctor`). Until approved they see only "Waiting for check" and the database shows them nothing.
   The owner's page `/admin` (only healthcare.biluna@gmail.com) lists applicants with a link to BMDC's search,
   Approve / Reject with a reason. Rejecting ends every share at once. Database: `0016_doctor_portal.sql`,
   checks: `supabase/tests/0016_doctor_portal.sql` (30 PASS).
   Live 8 Dec. Added the same day (owner's request): doctors use BiLuna for their own health. "My health" in the
   doctor menu opens the patient side, own data only (`0017_doctor_as_patient.sql`, 23 PASS); every "my ..." query
   now names the person explicitly so "mine" and "shared with me" never mix (summaries, notes, delete, download).
2. Doctor profile with a "Checked by BiLuna" badge (`/doctor/profile`: workplace, languages, about me; specialty and
   BMDC stay as checked); patients choose among approved doctors in the summary panel (A to Z, specialty filter,
   never "best"; one doctor at a time, switching means stopping first); the patient's access history under each
   summary (shared, opened, note, stopped), read from `share_events`, which only the database writes.
3. Doctor home: New and Answered tabs with counts (`?tab=answered`, newest first); notes marked "Written by Dr. ___, not by BiLuna" for the patient, with a preview of that label under the doctor's note box.
4. BiLuna for doctors: clinical-language chat, "Make it simple Bangla for the patient", never prescribes.
