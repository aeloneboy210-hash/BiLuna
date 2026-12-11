/**
 * Continuous Knowledge Updates: a doctor's check belongs to one version of a card's text. The version is an
 * 8-letter fingerprint of the text (FNV-1a), so editing a card, even by one letter, asks for a new check.
 * The database (0020_card_reviews.sql) only counts checks whose fingerprint matches the current one.
 */
import type { CardId } from './catalog'
import { CONTENT } from './content'

export function fingerprint(text: string): string {
  let h = 0x811c9dc5
  for (const byte of new TextEncoder().encode(text)) {
    h ^= byte
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** The current fingerprint of every card, from the text the AI reads. */
export function cardVersions(): Record<CardId, string> {
  return Object.fromEntries(Object.entries(CONTENT).map(([id, c]) => [id, fingerprint(c.facts)])) as Record<CardId, string>
}

export type ReviewState = 'todo' | 'ok' | 'change' | 'updated'

/** Where one doctor stands on one card: not checked yet, looks right, asked for a change, or the card changed since. */
export function reviewState(mine: { version: string; verdict: 'ok' | 'change' } | undefined, current: string): ReviewState {
  if (!mine) return 'todo'
  if (mine.version !== current) return 'updated'
  return mine.verdict
}

/**
 * The order a doctor sees the cards in, one at a time: the ones waiting for this doctor (never checked by them, or
 * changed since) first, and among those the ones no doctor has checked yet. Cards this doctor already answered come
 * last, so they can still be opened again.
 */
export function cardOrder<T extends string>(ids: readonly T[], state: (id: T) => ReviewState, checkedByAnyone: (id: T) => boolean): T[] {
  const rank = (id: T) => {
    const s = state(id)
    const waiting = s === 'todo' || s === 'updated'
    return waiting ? (checkedByAnyone(id) ? 1 : 0) : 2
  }
  return ids
    .map((id, i) => ({ id, i, r: rank(id) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.id)
}

/** The card to show: the one asked for if it exists, else the first card waiting for this doctor, else null (all done). */
export function pickCard<T extends string>(order: readonly T[], asked: string | undefined, waiting: (id: T) => boolean): T | null {
  const found = order.find((id) => id === asked)
  if (found) return found
  return order.find(waiting) ?? null
}
