<div align="center">

<img src="docs/banner.svg" alt="BiLuna: Your Personal Healthcare AI Companion" width="100%">

<br>

[![Live site](https://img.shields.io/badge/Live-biluna.vercel.app-008AFF?style=for-the-badge)](https://biluna.vercel.app)

![Next.js 16](https://img.shields.io/badge/Next.js-16-061B3A?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-061B3A?logo=react&logoColor=00E0FF)
![TypeScript](https://img.shields.io/badge/TypeScript-5-061B3A?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-061B3A?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Hobby-061B3A?logo=vercel&logoColor=white)
![Languages](https://img.shields.io/badge/Languages-English%20%2B%20Bangla-008AFF)
![Cost](https://img.shields.io/badge/Runs%20on-free%20plans-66F0FF)

**[What it is](#what-it-is)** ·
**[Modules](#the-eight-modules)** ·
**[Portals](#three-portals)** ·
**[Safety](#safety-by-design)** ·
**[Architecture](#how-it-fits-together)** ·
**[Run it](#run-it-locally)** ·
**[Status](#honest-status)** ·
**[Credits](#credits)**

</div>

<br>

## What it is

**BiLuna is a healthcare AI companion built for Bangladesh.** It helps a person understand their own health, medicines, nearby care and costs, in plain **English or Bangla**, and it is designed so that being careful always comes before being clever.

It is not a doctor and does not pretend to be one. It explains, organises and points people to the right next step. The people and the clinics stay in charge of the care.

| Principle | What it means |
|---|---|
| **Built for people here** | Bangla throughout, Bangladeshi medicine register (DGDA), local places, 999 emergency number, costs in taka. |
| **Safety is code, not a promise** | The dangerous cases are caught by fixed rules before the AI is ever asked. Access rules are enforced by the database. |
| **Free to run** | Vercel Hobby, Supabase Free and the Cloudflare Workers AI free tier. No paid add-ons. |

<br>

## The eight modules

BiLuna is organised into eight modules, all reachable from the Patient Portal.

| Module | What it does | Status |
|---|---|---|
| **BiLuna Health** | The home of the app: a chat that can do almost anything, a detailed health profile, reading of uploaded reports and prescriptions, and an interactive **3D body** (bones and organs) opened from the chat. | ✅ Live |
| **BiLuna Intelligence** | The brain behind the chat: routing, safety checks, and a set of small capabilities. Voice and offline mode are still on the roadmap. | ✅ Live |
| **BiLuna Medicine** | Medicine lists and reminders, a genuine-medicine check against the DGDA register, recalls and safety warnings, a pharmacy finder, family helper access, price notes, and questions to a pharmacist. | ✅ Live |
| **BiLuna Navigator** | Find care near you (hospitals, clinics, diagnostic centres), an emergency view that puts 999 first, find a BiLuna doctor and request an appointment, and a saved care journey. | ✅ Live |
| **BiLuna Academy** | Explore and learn from real sources (OpenAlex and Wikipedia) with citations, a research workspace, and a chat that links its sources. | ✅ Live |
| **BiLuna Economics** | Medicine and care prices with labelled sources, personal health expenses and a monthly budget, and a researched directory of financial assistance. | ✅ Live |
| **BiLuna Wellness** | A new health tip every day (100 written tips). The rest of the module is planned. | 🚧 Under development |
| **BiLuna Careers** | Planned. | 🗺️ Roadmap |

<br>

## Three portals

| Portal | For | Status |
|---|---|---|
| **Patient Portal** | Anyone looking after their own health or a family member's. Sign up with Google or email. | ✅ Live |
| **Healthcare Professional Portal** | Doctors. A new doctor account is **approved by hand** after a registration check, and a doctor only ever sees what a patient has chosen to share, for as long as that sharing is switched on. | ✅ Live |
| **Hospitals & Organizations Portal** | Hospitals, clinics and pharmacies. The screens exist but show sample data only. | 🚧 Under development |

<br>

## Safety by design

These rules are built into the code and the database. They are not left to the AI's good behaviour.

- **It never diagnoses.** It offers possible explanations and next steps, never "the cause".
- **Danger phrases never wait for the AI.** Every message is checked against a fixed list first, in English, Bangla and Banglish. A match shows the emergency card (**call 999**) straight away.
- **It says how sure it is.** Health answers end with a plain *How sure I am* line: what it is fairly sure of, and what a clinician must check.
- **It never changes a medicine.** No approving, rejecting or adjusting a medicine or a dose. A dose guard and a conflict check run in code, not in the AI.
- **It never ranks doctors.** No "best doctor". An appointment stays **Requested, not confirmed** until the provider confirms it.
- **Unclear is marked unclear.** If a photo of a report or prescription is hard to read, BiLuna says so instead of guessing.
- **Access is enforced by the database.** Every table has row-level security. A patient sees their own data, and a doctor sees only what was shared with them. Every access is logged.
- **Your data is yours.** Sharing needs consent and can be revoked. Uploaded files are read once and not kept. Conversations are not used to train any model.
- **Every screen speaks both languages.** Each piece of text exists in English and in Bangla, and every screen works on a laptop and on a 360 px phone.

<br>

### How a chat message is handled

```mermaid
flowchart TD
    A["Message<br/>English, Bangla or Banglish"] --> B["Input checks"]
    B --> C{"Danger phrase?"}
    C -- "Yes" --> D["Emergency card<br/>Call 999"]
    C -- "No" --> E["Route the request"]
    E --> F["Coordinator"]
    F --> G["AI model"]
    G --> H["Code safety checks<br/>no diagnosis, dose guard,<br/>conflicts, source check"]
    H --> I["Reply with<br/>How sure I am"]

    classDef navy fill:#061B3A,stroke:#008AFF,color:#ffffff;
    classDef red fill:#7A1F2B,stroke:#FF6B7A,color:#ffffff;
    classDef blue fill:#008AFF,stroke:#00E0FF,color:#ffffff;
    class A,B,C,E,F,G navy;
    class D red;
    class H,I blue;
```

<br>

## How it fits together

```mermaid
flowchart LR
    U["Browser or phone<br/>English and Bangla"] --> V["Next.js 16 app<br/>Vercel, Mumbai region"]
    V --> S[("Supabase<br/>Auth, Postgres,<br/>row-level security,<br/>audit log")]
    V --> C["Cloudflare Workers AI<br/>Gemma 4"]
    V --> O["Outside data<br/>OpenStreetMap, OpenAlex,<br/>Wikipedia, DGDA register"]

    classDef navy fill:#061B3A,stroke:#008AFF,color:#ffffff;
    classDef blue fill:#008AFF,stroke:#00E0FF,color:#ffffff;
    class U,O navy;
    class V,S,C blue;
```

One Next.js app does the screens and the server work. Supabase holds sign-in, data and the access rules. The AI is a hosted open model, so BiLuna runs no GPU of its own.

### Tech stack

| Layer | What is used |
|---|---|
| **App** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| **3D body** | three.js, with models in `public/models/anatomy` (about 1.4 MB) |
| **Data and sign-in** | Supabase: Postgres, Auth, row-level security, security-definer functions |
| **AI** | Gemma 4 on Cloudflare Workers AI. Google Gemini is used only as a fallback when the Cloudflare keys are missing. |
| **Outside sources** | OpenStreetMap (places), OpenAlex and Wikipedia (Academy), the public DGDA register (medicines) |
| **Hosting** | Vercel Hobby plan |
| **Type** | Inter, Manrope, Space Grotesk, and Hind Siliguri for Bangla |
| **Tests** | Vitest for the code, plain SQL files for the database rules |

<br>

## Project layout

```text
BiLuna/
├── src/
│   ├── app/               Screens and routes
│   │   ├── (site)/        Public pages: welcome, sign in, sign up, roadmap, security, legal
│   │   ├── (portal)/      The three portals: patient, doctor, org
│   │   └── auth/          Sign-in callbacks and email confirmation
│   ├── components/        Interface pieces, grouped by module
│   └── lib/               The logic, one folder per module
│       ├── health/ intelligence/ medicine/ navigator/ academy/ economics/ ...
│       ├── security/      Emergency check and safety rules
│       ├── i18n/          English and Bangla text
│       └── supabase/      Database clients
├── supabase/
│   ├── migrations/        The database, step by step
│   └── tests/             SQL tests for the access rules
├── tests/                 Vitest unit tests
├── public/
│   ├── brand/             Logo and brand images
│   └── models/            3D anatomy files and their licences
└── docs/                  Banner and project plans
```

<br>

## Run it locally

You need **Node.js 22 or newer** (the AI SDK requires it).

```bash
git clone https://github.com/aeloneboy210-hash/BiLuna.git
cd BiLuna
npm install
```

Create a file called `.env.local` in the project folder:

```bash
# Supabase (Project settings, then API)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

# AI: Cloudflare Workers AI
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_AI_TOKEN=

# Optional
BILUNA_CF_MODEL=                 # defaults to @cf/google/gemma-4-26b-a4b-it
GOOGLE_GENERATIVE_AI_API_KEY=    # Gemini fallback, used only if Cloudflare keys are missing
BILUNA_AI_MODEL=                 # Gemini model name for that fallback
BILUNA_DEMO_PASSWORD=            # only for the sample Hospitals & Organizations account
```

Then start it:

```bash
npm run dev
```

and open <http://localhost:3000>.

> **Keep secrets out of the repository.** Keys go in `.env.local` (which Git ignores) or in the hosting dashboard. Never commit them and never put them in browser code.

The app expects a Supabase project with the schema from `supabase/migrations` applied. A fully scripted from-scratch setup is not written up yet.

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Make the production build |
| `npm start` | Run the production build |
| `npm run lint` | Check the code style |
| `npm test` | Run the unit tests |

<br>

## Tests

There are **more than a thousand unit tests**, with the safety rules and the medicine logic covered most heavily. Run them with `npm test`, and check types with `npx tsc --noEmit`.

The database has its own tests in `supabase/tests/`. They check that each person can see only what they should. Each SQL file is run in the Supabase SQL editor and finishes by deliberately rolling back, so it never leaves data behind. A passing run ends with a *passed* row.

<br>

## Honest status

BiLuna is live, but it is young. This is where it stands:

- **Not a medical device.** It does not diagnose, treat or replace a clinician, and it has not been clinically validated.
- **Guideline cards are not doctor-reviewed yet.** The cards come from public WHO, UNICEF, NHS and CDC guidance and are labelled as such.
- **Hospitals & Organizations Portal is under development.** It shows sample data only.
- **Voice and offline mode** are on the roadmap.
- **Wellness and Careers** are not built yet, apart from the daily health tips.
- **Medicine data** comes from the public DGDA register and may be out of date. The app links to the official source.
- **No licence has been chosen yet.** Until one is added, the code is shared for reading only and all rights are reserved, so please ask before reusing it.

<br>

## Credits

**3D anatomy**

- **Z-Anatomy**, the libre 3D atlas of anatomy, by Gauthier Kervyn and Marcin Zielinski (CC BY-SA 4.0).
- **BodyParts3D**, The Database Center for Life Science (CC BY-SA 2.1 Japan).
- The skeleton and organ files are shared under **CC BY-SA 4.0**. Changes made for BiLuna: reduced detail and compressed for the web.
- The kidneys are *Kidney* by **Lissie Cowley** (CC BY-NC 4.0), kept in their own file because it is **non-commercial only**. BiLuna is a free, non-commercial app. If it ever earns money, that file must be replaced.
- Full licence text and links: [`public/models/ATTRIBUTION.md`](public/models/ATTRIBUTION.md).

**Data and services**

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- Research discovery by [OpenAlex](https://openalex.org); articles from [Wikipedia](https://www.wikipedia.org).
- Medicine register from the Directorate General of Drug Administration (DGDA), Bangladesh.
- Health guidance summarised from WHO, UNICEF, NHS and CDC public material.
- AI served by Cloudflare Workers AI, running Google's Gemma 4.

<br>

<div align="center">

**BiLuna** · Your Personal Healthcare AI Companion

Made in Bangladesh, for people in Bangladesh.

</div>
