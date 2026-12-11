import { CATALOG } from '@/lib/knowledge/catalog'
import { cardOrder, cardVersions, fingerprint, pickCard, reviewState } from '@/lib/knowledge/version'

test('a fingerprint is 8 small hex letters, the same for the same text', () => {
  expect(fingerprint('Drink ORS.')).toMatch(/^[0-9a-f]{8}$/)
  expect(fingerprint('Drink ORS.')).toBe(fingerprint('Drink ORS.'))
})

test('any change to the text, even one letter, gives a new fingerprint', () => {
  expect(fingerprint('Drink ORS.')).not.toBe(fingerprint('Drink ORS!'))
  expect(fingerprint('a')).not.toBe(fingerprint('b'))
})

test('Bangla text works too', () => {
  expect(fingerprint('খাবার স্যালাইন')).toMatch(/^[0-9a-f]{8}$/)
  expect(fingerprint('খাবার স্যালাইন')).not.toBe(fingerprint('খাবার স্যালাইন।'))
})

test('every card in the catalog has a fingerprint, and they are all different', () => {
  const v = cardVersions()
  expect(Object.keys(v).sort()).toEqual(CATALOG.map((c) => c.id).sort())
  expect(new Set(Object.values(v)).size).toBe(CATALOG.length)
})

test("a doctor's check is for the current text, an older text, or missing", () => {
  expect(reviewState(undefined, 'aaaa1111')).toBe('todo')
  expect(reviewState({ version: 'aaaa1111', verdict: 'ok' }, 'aaaa1111')).toBe('ok')
  expect(reviewState({ version: 'aaaa1111', verdict: 'change' }, 'aaaa1111')).toBe('change')
  expect(reviewState({ version: 'aaaa1111', verdict: 'ok' }, 'bbbb2222')).toBe('updated')
})

test('one card at a time: cards nobody has checked first, then ones others checked, then ones I answered', () => {
  const state = { a: 'ok', b: 'todo', c: 'todo', d: 'updated', e: 'change' } as const
  const others = new Set(['b'])
  const order = cardOrder(
    ['a', 'b', 'c', 'd', 'e'] as const,
    (id) => state[id],
    (id) => others.has(id),
  )
  expect(order).toEqual(['c', 'd', 'b', 'a', 'e'])
})

test('the card shown: the one asked for, else the next waiting one, else none (all done)', () => {
  const order = ['c', 'd', 'b', 'a'] as const
  const waiting = (id: string) => id === 'c' || id === 'd'
  expect(pickCard(order, 'a', waiting)).toBe('a')
  expect(pickCard(order, undefined, waiting)).toBe('c')
  expect(pickCard(order, 'nonsense', waiting)).toBe('c')
  expect(pickCard(order, undefined, () => false)).toBeNull()
})
