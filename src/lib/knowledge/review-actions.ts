'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireSignedIn } from '@/lib/auth/require-portal'
import { getDict } from '@/lib/i18n/server'
import { CATALOG, type CardId } from './catalog'
import { saveCardReview } from './reviews'

export type CardReviewState = { error: string | null; saved: boolean }

/** A checked doctor marks a guideline card "Looks right" or "Needs a change" (with a note), then sees the next card. */
export async function reviewCard(_prev: CardReviewState, formData: FormData): Promise<CardReviewState> {
  const { dict } = await getDict()
  const t = dict.doctor.cards
  const session = await requireSignedIn()
  if (session.role !== 'doctor' || session.isDemo) return { error: t.failed, saved: false }
  const cardId = String(formData.get('card') ?? '')
  const verdict = formData.get('verdict') === 'change' ? 'change' : 'ok'
  const note = String(formData.get('note') ?? '').trim()
  if (!CATALOG.some((c) => c.id === cardId)) return { error: t.failed, saved: false }
  if (verdict === 'change' && note.length < 3) return { error: t.noteNeeded, saved: false }
  if (note.length > 1000) return { error: t.noteTooLong, saved: false }
  const ok = await saveCardReview(cardId as CardId, verdict, note || null)
  if (!ok) return { error: t.failed, saved: false }
  revalidatePath('/doctor/knowledge')
  revalidatePath('/doctor')
  // On to the next card that is waiting (the page picks it).
  redirect('/doctor/knowledge')
}
