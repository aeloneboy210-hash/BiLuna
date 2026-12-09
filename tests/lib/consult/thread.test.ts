import { cleanMessage, lastOf, mergeMessages, messageError, needsReply, MESSAGE_MAX, type ChatMessage } from '@/lib/consult/thread'

const m = (id: number, sender: 'patient' | 'doctor', at: string, body = 'x'): ChatMessage => ({ id, sender, body, at })

test('a message is trimmed; empty or too long is refused before it is sent', () => {
  expect(cleanMessage('  Hello doctor \n')).toBe('Hello doctor')
  expect(cleanMessage('   ')).toBeNull()
  expect(cleanMessage(undefined)).toBeNull()
  expect(cleanMessage(42)).toBeNull()
  expect(cleanMessage('x'.repeat(MESSAGE_MAX))).toHaveLength(MESSAGE_MAX)
  expect(cleanMessage('x'.repeat(MESSAGE_MAX + 1))).toBeNull()
})

test('the database limit is 1000 letters', () => {
  expect(MESSAGE_MAX).toBe(1000)
})

test('database refusals become plain message keys', () => {
  expect(messageError('message_limit')).toBe('limit')
  expect(messageError('new row violates row-level security policy for table "share_messages"')).toBe('stopped')
  expect(messageError('empty_message')).toBe('failed')
  expect(messageError(undefined)).toBe('failed')
})

test('new messages from a refresh join the old ones once, in time order', () => {
  const old = [m(1, 'patient', '2026-12-09T01:00:00Z'), m(2, 'doctor', '2026-12-09T02:00:00Z')]
  const fresh = [m(2, 'doctor', '2026-12-09T02:00:00Z'), m(3, 'patient', '2026-12-09T03:00:00Z')]
  expect(mergeMessages(old, fresh).map((x) => x.id)).toEqual([1, 2, 3])
})

test('a message waiting to send (negative id) is replaced by the saved one, not shown twice', () => {
  const pending = [m(1, 'patient', '2026-12-09T01:00:00Z'), m(-1, 'patient', '2026-12-09T01:05:00Z', 'Hi')]
  const saved = [m(1, 'patient', '2026-12-09T01:00:00Z'), m(7, 'patient', '2026-12-09T01:05:01Z', 'Hi')]
  expect(mergeMessages(pending, saved, { dropPending: true }).map((x) => x.id)).toEqual([1, 7])
})

test('the last message decides who is waiting', () => {
  expect(lastOf([])).toBeNull()
  expect(lastOf([m(1, 'patient', '2026-12-09T01:00:00Z'), m(2, 'doctor', '2026-12-09T02:00:00Z')])).toEqual({
    sender: 'doctor',
    at: '2026-12-09T02:00:00Z',
  })
  expect(needsReply(null)).toBe(true)
  expect(needsReply({ sender: 'patient', at: 'x' })).toBe(true)
  expect(needsReply({ sender: 'doctor', at: 'x' })).toBe(false)
})
