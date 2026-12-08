import 'server-only'
import { db } from '@/lib/health/chat-store'

export type DoctorStatus = 'pending' | 'approved' | 'rejected'

export type MyDoctorDetails = {
  specialty: string
  bmdc: string
  workplace: string
  languages: ('en' | 'bn')[]
  status: DoctorStatus
  reason: string | null
  submittedAt: string
  /** A short "about me" the doctor wrote for patients, or null. */
  bio: string | null
}

export type DoctorApplication = Omit<MyDoctorDetails, 'bio'> & {
  id: string
  name: string
  email: string
  reviewedAt: string | null
}

const langs = (v: unknown): ('en' | 'bn')[] => (Array.isArray(v) ? v.filter((l): l is 'en' | 'bn' => l === 'en' || l === 'bn') : [])
const status = (v: unknown): DoctorStatus => (v === 'approved' || v === 'rejected' ? v : 'pending')

/** The signed-in doctor's own details and check status. The database shows a doctor only their own row. */
export async function myDoctorDetails(): Promise<MyDoctorDetails | null> {
  const supabase = await db()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase
    .from('doctor_details')
    .select('specialty, bmdc_number, workplace, languages, status, review_reason, submitted_at, bio')
    .eq('doctor_id', user.id)
    .maybeSingle()
  if (!data) return null
  return {
    specialty: String(data.specialty),
    bmdc: String(data.bmdc_number),
    workplace: String(data.workplace),
    languages: langs(data.languages),
    status: status(data.status),
    reason: data.review_reason ? String(data.review_reason) : null,
    submittedAt: String(data.submitted_at),
    bio: data.bio ? String(data.bio) : null,
  }
}

/** For showing the admin link only. The database checks admin rights again on every admin action. */
export async function isAdmin(): Promise<boolean> {
  const { data, error } = await (await db()).rpc('am_i_admin')
  return !error && data === true
}

/** Every real doctor who has applied, waiting ones first. Refused by the database for anyone but the admin. */
export async function doctorApplications(): Promise<DoctorApplication[] | null> {
  const { data, error } = await (await db()).rpc('admin_doctors')
  if (error || !Array.isArray(data)) return null
  return data.map((d: Record<string, unknown>) => ({
    id: String(d.doctor_id),
    name: String(d.name ?? ''),
    email: String(d.email ?? ''),
    specialty: String(d.specialty),
    bmdc: String(d.bmdc_number),
    workplace: String(d.workplace),
    languages: langs(d.languages),
    status: status(d.status),
    reason: d.review_reason ? String(d.review_reason) : null,
    submittedAt: String(d.submitted_at),
    reviewedAt: d.reviewed_at ? String(d.reviewed_at) : null,
  }))
}
