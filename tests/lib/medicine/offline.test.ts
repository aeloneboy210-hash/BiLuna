import { canQueue, enqueue, parseQueue, type QueuedDose } from '@/lib/medicine/offline'

const d = (over: Partial<QueuedDose>): QueuedDose => ({ medicineId: 'm1', day: '2026-12-11', slot: '08:00', status: 'taken', at: 1, ...over })

test('a later tap on the same dose replaces the earlier one; others are kept in order', () => {
  let q = enqueue([], d({}))
  q = enqueue(q, d({ slot: '21:00' }))
  q = enqueue(q, d({ status: 'missed', at: 2 }))
  expect(q.map((x) => `${x.slot}:${x.status}`)).toEqual(['21:00:taken', '08:00:missed'])
})

test('the queue keeps at most 200 taps', () => {
  let q: QueuedDose[] = []
  for (let i = 0; i < 250; i++) q = enqueue(q, d({ medicineId: `m${i}` }))
  expect(q).toHaveLength(200)
  expect(q[199].medicineId).toBe('m249')
})

test('reading the stored queue drops anything malformed', () => {
  expect(parseQueue(null)).toEqual([])
  expect(parseQueue('not json')).toEqual([])
  expect(parseQueue(JSON.stringify([d({}), { ...d({}), status: 'eaten' }, { ...d({}), slot: '25:00' }, 'x']))).toEqual([d({})])
})

test('a page saved on an earlier day cannot queue taps', () => {
  expect(canQueue('2026-12-11', '2026-12-11')).toBe(true)
  expect(canQueue('2026-12-10', '2026-12-11')).toBe(false)
})
