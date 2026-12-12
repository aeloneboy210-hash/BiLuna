-- A fuller health profile (13 Dec): the more BiLuna knows about the person (only what they choose to fill in), the
-- better its answers fit them. Every field is optional, and BiLuna uses the profile in chats only while the person's
-- "use my profile" switch is on. Own rows only, as before (the existing rules cover the new columns).
alter table public.health_profiles
  add column sex text check (sex in ('female', 'male', 'other')),
  add column height_cm int check (height_cm between 40 and 250),
  add column weight_kg numeric(5, 1) check (weight_kg between 1 and 300),
  add column pregnancy text check (pregnancy in ('pregnant', 'breastfeeding', 'no', 'not_sure')),
  add column smoking text check (smoking in ('never', 'former', 'current')),
  add column chewing text check (chewing in ('never', 'former', 'current')),
  add column alcohol text check (alcohol in ('never', 'sometimes', 'often')),
  add column activity text check (activity in ('low', 'medium', 'high')),
  add column sleep_hours int check (sleep_hours between 0 and 24),
  add column diet text check (char_length(diet) <= 120),
  add column surgeries text check (char_length(surgeries) <= 200),
  add column family_history text check (char_length(family_history) <= 200),
  add column disabilities text check (char_length(disabilities) <= 200),
  add column vaccinations text check (char_length(vaccinations) <= 200),
  add column occupation text check (char_length(occupation) <= 80),
  add column district text check (char_length(district) <= 60);
