# Healthcare Professional Portal (approved by the owner 2 Dec)

Four steps, each on a test link before it goes live.

1. **Doctors join, the owner approves** (this step). Sign-up has "I'm a patient" / "I'm a healthcare professional".
   A professional signs up, agrees to the terms, then sends specialty, BMDC number, workplace and languages
   (`/join/doctor`). Until approved they see only "Waiting for check" and the database shows them nothing.
   The owner's page `/admin` (only healthcare.biluna@gmail.com) lists applicants with a link to BMDC's search,
   Approve / Reject with a reason. Rejecting ends every share at once. Database: `0016_doctor_portal.sql`,
   checks: `supabase/tests/0016_doctor_portal.sql` (30 PASS).
2. Doctor profile with a "Checked by BiLuna" badge; patients choose among approved doctors (alphabetical, by
   specialty, never "best"); the patient's access history (shared, opened, note, stopped).
3. Doctor home: New and Answered; notes marked "Written by Dr. ___, not by BiLuna".
4. BiLuna for doctors: clinical-language chat, "Make it simple Bangla for the patient", never prescribes.
