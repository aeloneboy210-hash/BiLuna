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
