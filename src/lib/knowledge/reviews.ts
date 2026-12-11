import 'server-only'
import { db } from '@/lib/health/chat-store'
import { CATALOG, type CardId } from './catalog'
import { cardVersions } from './version'

export type CardCheck = { doctorName: string; at: string }
export type MyCardReview = { version: string; verdict: 'ok' | 'change'; note: string | null; at: string }
export type AdminCardReview = {
  cardId: CardId
  current: boolean
  doctorName: string
  verdict: 'ok' | 'change'
  note: string | null
  at: string
}

const isCard = (id: unknown): id is CardId => CATALOG.some((c) => c.id === id)

/**
 * Which cards a doctor has checked at their CURRENT text, by whom and when. For every signed-in person (the chat
 * shows "Checked by a doctor"). Only "looks right" checks from doctors who are still approved count.
 */
export async function cardChecks(): Promise<Partial<Record<CardId, CardCheck>>> {
  const { data, error } = await (await db()).rpc('card_checks', { p_versions: cardVersions() })
  if (error || !Array.isArray(data)) return {}
  const out: Partial<Record<CardId, CardCheck>> = {}
  for (const r of data as { card_id: string; doctor_name: string; checked_at: string }[]) {
    if (isCard(r.card_id)) out[r.card_id] = { doctorName: String(r.doctor_name), at: String(r.checked_at) }
  }
  return out
}

/** The signed-in doctor's own checks, newest per card. */
export async function myCardReviews(): Promise<Partial<Record<CardId, MyCardReview>>> {
  const { data } = await (
    await db()
  )
    .from('card_reviews')
    .select('card_id, card_version, verdict, note, updated_at')
    .order('updated_at', { ascending: false })
  const out: Partial<Record<CardId, MyCardReview>> = {}
  for (const r of data ?? []) {
    if (isCard(r.card_id) && !out[r.card_id]) {
      out[r.card_id] = {
        version: String(r.card_version),
        verdict: r.verdict === 'change' ? 'change' : 'ok',
        note: r.note ? String(r.note) : null,
        at: String(r.updated_at),
      }
    }
  }
  return out
}

/** Saves a doctor's check for the card's current text (one per card version; a second tap changes it). */
export async function saveCardReview(cardId: CardId, verdict: 'ok' | 'change', note: string | null): Promise<boolean> {
  const version = cardVersions()[cardId]
  const supabase = await db()
  const row = { card_id: cardId, card_version: version, verdict, note: verdict === 'change' ? note : null }
  const { error } = await supabase.from('card_reviews').insert(row)
  if (!error) return true
  if (error.code !== '23505') return false
  const { error: updateError } = await supabase
    .from('card_reviews')
    .update({ verdict, note: row.note })
    .eq('card_id', cardId)
    .eq('card_version', version)
  return !updateError
}

/** For the owner: every check with its note; `current` says whether it is about the card's current text. */
export async function adminCardReviews(): Promise<AdminCardReview[]> {
  const { data, error } = await (await db()).rpc('admin_card_reviews')
  if (error || !Array.isArray(data)) return []
  const versions = cardVersions()
  return (
    data as { card_id: string; card_version: string; doctor_name: string; verdict: string; note: string | null; updated_at: string }[]
  )
    .filter((r) => isCard(r.card_id))
    .map((r) => ({
      cardId: r.card_id as CardId,
      current: versions[r.card_id as CardId] === r.card_version,
      doctorName: String(r.doctor_name),
      verdict: r.verdict === 'change' ? ('change' as const) : ('ok' as const),
      note: r.note ? String(r.note) : null,
      at: String(r.updated_at),
    }))
}
