# Chat-first Patient Portal

Goal: a patient who signs in lands on the BiLuna chat. A "Features" button shows every feature by name, and any
feature can be used through the chat or opened on its own. Theme stays flat white and blue. Approved 2 Dec 2026.

## What people see

- `/patient` is the chat (the BiLuna Health chat, which BiLuna Intelligence coordinates). Above it: a short
  greeting and an "All features" button.
- `/patient/features`: a grid of feature cards grouped by module. Each card: icon, small tag, name, one line.
  Ready now: Ask BiLuna, Where does it hurt? (3D body), Explain my report, Read my prescription, Translate a
  report, Prepare for my doctor (Health); My health profile (Intelligence). Coming soon (dim, lead to the
  roadmap): Medicine reminders, Find a doctor or hospital, Learn about the body, Cost help, Wellness, Careers.
- One feature on its own: `/patient?f=<feature>` opens the chat with that tool already open and a header with the
  feature's name, a one-line hint and "← Full chat". The body opens the 3D picker; report, prescription and
  translate open the upload box. My health profile opens the Intelligence page.
- A red "Emergency" button in the top bar of every patient page opens the emergency card (999, 16263) at once,
  with no typing and no AI involved.
- The old dashboard moves to `/patient/dashboard` ("My dashboard" in the menu). `/patient/health` still works:
  it forwards to `/patient` with the same chat.
- Menu (patient): Chat, Features, My dashboard, then Intelligence … Economics.

## Rules

- Feature names come from one list (`src/lib/features.ts`); every module has at least one card; a coming-soon card
  never opens a fake feature; an unknown `?f=` value is ignored.
- Every new string in English and Bangla. Layout works at 360 px and on a laptop.

## Tests

- `tests/lib/features.test.ts`: the list, links, which panel each feature opens, unknown values ignored.
- `tests/lib/nav.test.ts`, `tests/lib/modules.test.ts`: the new menu and Health's new address.
