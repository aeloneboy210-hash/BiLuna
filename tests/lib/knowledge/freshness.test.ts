import { CATALOG, lastUpdated } from '@/lib/knowledge/catalog'

const DAY = 24 * 60 * 60 * 1000

test('every guideline card says when it was last updated from its sources, as a real date', () => {
  for (const c of CATALOG) {
    expect(c.updated, c.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(Number.isNaN(Date.parse(c.updated)), c.id).toBe(false)
    expect(Date.parse(c.updated), `${c.id} is dated in the future`).toBeLessThanOrEqual(Date.now() + DAY)
  }
})

// Continuous Knowledge Updates: this test fails once any card goes a year without being checked against its
// sources and updated. Then: re-read the source pages, update the card's text, and set its new date.
test('no guideline card is more than a year old', () => {
  const stale = CATALOG.filter((c) => Date.now() - Date.parse(c.updated) > 365 * DAY).map((c) => `${c.id} (${c.updated})`)
  expect(stale).toEqual([])
})

test('under an answer, the date shown is the oldest of the cards used, so it never looks newer than it is', () => {
  expect(lastUpdated(['fever'])).toBe(CATALOG.find((c) => c.id === 'fever')!.updated)
  expect(lastUpdated([])).toBeNull()
})
