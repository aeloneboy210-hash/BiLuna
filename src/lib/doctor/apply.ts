/**
 * Joining as a healthcare professional: the form's rules, the same ones the database checks again
 * (apply_as_doctor in 0016_doctor_portal.sql). Shared by the server action and its tests.
 */

export const SPECIALTIES = [
  'medicine',
  'family_medicine',
  'paediatrics',
  'gynaecology',
  'surgery',
  'orthopaedics',
  'cardiology',
  'neurology',
  'psychiatry',
  'dermatology',
  'ent',
  'ophthalmology',
  'dentistry',
  'nursing',
  'pharmacy',
  'physiotherapy',
  'nutrition',
  'other',
] as const
export type Specialty = (typeof SPECIALTIES)[number]

export type Application = { specialty: Specialty; bmdc: string; workplace: string; languages: ('en' | 'bn')[] }

export type ApplicationError =
  | 'badSpecialty'
  | 'badBmdc'
  | 'badWorkplace'
  | 'badLanguages'
  | 'bmdcTaken'
  | 'hasPatientData'
  | 'alreadyApplied'
  | 'demoAccount'
  | 'failed'

const BMDC = /^[A-Z]{0,4}-?[0-9]{1,7}$/

/** Upper case, no spaces: "a- 12345" becomes "A-12345". Null when it cannot be a BMDC number. */
export function cleanBmdc(value: unknown): string | null {
  const v = String(value ?? '')
    .replace(/\s+/g, '')
    .toUpperCase()
  return BMDC.test(v) ? v : null
}

export function parseApplication(form: FormData): { ok: true; value: Application } | { ok: false; error: ApplicationError } {
  const specialty = String(form.get('specialty') ?? '')
  if (!(SPECIALTIES as readonly string[]).includes(specialty)) return { ok: false, error: 'badSpecialty' }
  const bmdc = cleanBmdc(form.get('bmdc'))
  if (!bmdc) return { ok: false, error: 'badBmdc' }
  const workplace = String(form.get('workplace') ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (workplace.length < 2 || workplace.length > 120) return { ok: false, error: 'badWorkplace' }
  const raw = form.getAll('languages').map(String)
  const languages = (['en', 'bn'] as const).filter((l) => raw.includes(l))
  if (languages.length === 0 || raw.some((l) => l !== 'en' && l !== 'bn')) return { ok: false, error: 'badLanguages' }
  return { ok: true, value: { specialty: specialty as Specialty, bmdc, workplace, languages } }
}

const FROM_DATABASE: Record<string, ApplicationError> = {
  bad_specialty: 'badSpecialty',
  bad_bmdc: 'badBmdc',
  bad_workplace: 'badWorkplace',
  bad_languages: 'badLanguages',
  bmdc_taken: 'bmdcTaken',
  has_patient_data: 'hasPatientData',
  already_applied: 'alreadyApplied',
  demo_account: 'demoAccount',
}

/** The database's refusal (its error message) as one of the form's messages. */
export function applicationError(message: string | undefined): ApplicationError {
  return (message && FROM_DATABASE[message]) || 'failed'
}

/** The sign-up page's ?as=doctor and the welcome page's ?join=doctor. */
export function wantsDoctor(value: string | string[] | null | undefined): boolean {
  return (Array.isArray(value) ? value[0] : value) === 'doctor'
}
