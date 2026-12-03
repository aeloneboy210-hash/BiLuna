import { BMDC_SEARCH_URL, parseDecision } from '@/lib/doctor/review'

const form = (fields: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(fields)) f.append(k, v)
  return f
}
const id = '0b8c2a3e-1f2d-4c5b-8a9e-112233445566'

test('approve needs no reason', () => {
  expect(parseDecision(form({ doctor: id, decision: 'approved' }))).toEqual({
    ok: true,
    value: { doctor: id, decision: 'approved', reason: null },
  })
})

test('reject needs a reason, trimmed', () => {
  expect(parseDecision(form({ doctor: id, decision: 'rejected', reason: '   ' }))).toEqual({ ok: false, error: 'reasonNeeded' })
  expect(parseDecision(form({ doctor: id, decision: 'rejected', reason: '  Not on the BMDC list ' }))).toEqual({
    ok: true,
    value: { doctor: id, decision: 'rejected', reason: 'Not on the BMDC list' },
  })
})

test('a reason over 300 letters is refused', () => {
  expect(parseDecision(form({ doctor: id, decision: 'rejected', reason: 'x'.repeat(301) }))).toEqual({ ok: false, error: 'reasonTooLong' })
})

test('anything but a real id and approve/reject is refused', () => {
  expect(parseDecision(form({ doctor: 'abc', decision: 'approved' }))).toEqual({ ok: false, error: 'failed' })
  expect(parseDecision(form({ doctor: id, decision: 'pending' }))).toEqual({ ok: false, error: 'failed' })
})

test('the BMDC check link goes to the official BMDC site', () => {
  expect(new URL(BMDC_SEARCH_URL).hostname).toBe('www.bmdc.org.bd')
})
