import { CATALOG } from '@/lib/knowledge/catalog'
import { cardVersions, fingerprint, reviewState } from '@/lib/knowledge/version'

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
