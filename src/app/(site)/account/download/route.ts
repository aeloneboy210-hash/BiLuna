import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * "Download my data": one JSON file with everything BiLuna keeps about the signed-in person. Every read goes through
 * their own session, so the database's rules decide what is theirs; nothing else can appear. The download is written
 * to their history first; if that cannot be written, nothing is downloaded (fail-safe).
 */
export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } }
  if (!supabase || !user) return new NextResponse('Not signed in', { status: 401 })

  const logged = await supabase.rpc('log_my_action', { p_action: 'data_downloaded' })
  if (logged.error) return new NextResponse('Please try again in a minute.', { status: 503 })

  const [everything, notes, feedback, usage, events] = await Promise.all([
    supabase.rpc('my_data_export'),
    supabase.from('summary_reviews').select('summary_id, body, created_at, updated_at').eq('patient_id', user.id).order('created_at'),
    supabase.from('message_feedback').select('message_id, rating, created_at'),
    supabase.from('daily_usage').select('day, sent').order('day'),
    supabase.from('ai_events').select('kind, created_at').order('created_at'),
  ])
  if (everything.error || !everything.data) return new NextResponse('Please try again in a minute.', { status: 503 })
  const all = everything.data as Record<string, unknown>

  const file = {
    about: 'Everything BiLuna keeps about you, downloaded from your account. Uploaded files are never kept, so they are not here.',
    downloaded_at: new Date().toISOString(),
    ...all,
    account: { email: user.email, ...((all.account as Record<string, unknown> | null) ?? {}) },
    doctor_notes: notes.data ?? [],
    ratings: feedback.data ?? [],
    daily_usage: usage.data ?? [],
    activity: events.data ?? [],
  }

  return new NextResponse(JSON.stringify(file, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="biluna-my-data-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    },
  })
}
