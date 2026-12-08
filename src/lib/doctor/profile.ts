/**
 * A doctor editing their own profile: workplace, languages and a short "about me". The same limits as the database
 * (update_my_doctor_profile in 0016_doctor_portal.sql). Specialty and BMDC number change only through a new check.
 */

export type ProfileEdit = { workplace: string; languages: ('en' | 'bn')[]; bio: string | null }
export type ProfileError = 'badWorkplace' | 'badLanguages' | 'badBio' | 'failed'

export const BIO_MAX = 400

export function parseProfileEdit(form: FormData): { ok: true; value: ProfileEdit } | { ok: false; error: ProfileError } {
  const workplace = String(form.get('workplace') ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (workplace.length < 2 || workplace.length > 120) return { ok: false, error: 'badWorkplace' }
  const raw = form.getAll('languages').map(String)
  const languages = (['en', 'bn'] as const).filter((l) => raw.includes(l))
  if (languages.length === 0 || raw.some((l) => l !== 'en' && l !== 'bn')) return { ok: false, error: 'badLanguages' }
  const bio = String(form.get('bio') ?? '').trim()
  if (bio.length > BIO_MAX) return { ok: false, error: 'badBio' }
  return { ok: true, value: { workplace, languages, bio: bio || null } }
}

const FROM_DATABASE: Record<string, ProfileError> = {
  bad_workplace: 'badWorkplace',
  bad_languages: 'badLanguages',
  bad_bio: 'badBio',
}

export function profileError(message: string | undefined): ProfileError {
  return (message && FROM_DATABASE[message]) || 'failed'
}
