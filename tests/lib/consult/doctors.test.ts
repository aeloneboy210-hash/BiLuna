import { filterBySpecialty, historyLines, parseTab, sortDoctors, specialtiesIn, splitShared, type DoctorCard } from '@/lib/consult/doctors'

const doc = (id: string, name: string, specialty: string | null = 'medicine'): DoctorCard => ({
  id,
  name,
  specialty,
  workplace: 'Sample Clinic',
  languages: ['en'],
  bio: null,
})

test('doctors are listed by name, A to Z, ignoring capitals, never by any score', () => {
  const list = [doc('1', 'zahid'), doc('2', 'Amina'), doc('3', 'karim'), doc('4', 'Babul')]
  expect(sortDoctors(list).map((d) => d.name)).toEqual(['Amina', 'Babul', 'karim', 'zahid'])
})

test('sorting does not change the list it was given', () => {
  const list = [doc('1', 'B'), doc('2', 'A')]
  sortDoctors(list)
  expect(list.map((d) => d.id)).toEqual(['1', '2'])
})

test('two doctors with the same name keep a fixed order', () => {
  expect(sortDoctors([doc('b', 'Rahman'), doc('a', 'Rahman')]).map((d) => d.id)).toEqual(['a', 'b'])
})

test('the specialty filter shows only that specialty; "all" shows everyone', () => {
  const list = [doc('1', 'A', 'medicine'), doc('2', 'B', 'dentistry'), doc('3', 'C', 'medicine')]
  expect(filterBySpecialty(list, 'medicine').map((d) => d.id)).toEqual(['1', '3'])
  expect(filterBySpecialty(list, 'all')).toHaveLength(3)
})

test('the filter offers only specialties that have a doctor, in the usual order', () => {
  const list = [doc('1', 'A', 'dentistry'), doc('2', 'B', 'medicine'), doc('3', 'C', 'dentistry'), doc('4', 'D', null)]
  expect(specialtiesIn(list)).toEqual(['medicine', 'dentistry'])
})

test('the access history reads oldest first, with the doctor named when the patient can still see them', () => {
  const lines = historyLines(
    [
      { kind: 'opened', at: '2026-12-08T03:00:00Z', doctorId: 'd1' },
      { kind: 'shared', at: '2026-12-08T02:00:00Z', doctorId: 'd1' },
      { kind: 'stopped', at: '2026-12-08T05:00:00Z', doctorId: 'd2' },
      { kind: 'noted', at: '2026-12-08T04:00:00Z', doctorId: 'd1' },
    ],
    new Map([['d1', 'Dr. Amina']]),
  )
  expect(lines).toEqual([
    { kind: 'shared', at: '2026-12-08T02:00:00Z', doctorName: 'Dr. Amina' },
    { kind: 'opened', at: '2026-12-08T03:00:00Z', doctorName: 'Dr. Amina' },
    { kind: 'noted', at: '2026-12-08T04:00:00Z', doctorName: 'Dr. Amina' },
    { kind: 'stopped', at: '2026-12-08T05:00:00Z', doctorName: null },
  ])
})

test('unknown kinds of history are left out rather than shown wrongly', () => {
  expect(historyLines([{ kind: 'something', at: '2026-12-08T02:00:00Z', doctorId: 'd1' }], new Map())).toEqual([])
})

const item = (id: string, sharedAt: string, last: { sender: 'patient' | 'doctor'; at: string } | null) => ({ id, sharedAt, last })

test('the doctor home: New is waiting for the doctor (nobody wrote yet, or the patient wrote last); Answered is the doctor wrote last', () => {
  const { fresh, answered } = splitShared([
    item('a', '2026-12-08T01:00:00Z', null),
    item('b', '2026-12-08T02:00:00Z', { sender: 'doctor', at: '2026-12-08T03:00:00Z' }),
    item('c', '2026-12-08T04:00:00Z', null),
    item('d', '2026-12-07T01:00:00Z', { sender: 'doctor', at: '2026-12-08T05:00:00Z' }),
    item('e', '2026-12-07T02:00:00Z', { sender: 'patient', at: '2026-12-08T06:00:00Z' }),
  ])
  // Newest activity first: e (patient wrote 06:00), c (shared 04:00), a (shared 01:00).
  expect(fresh.map((s) => s.id)).toEqual(['e', 'c', 'a'])
  // Answered: the most recent doctor message first.
  expect(answered.map((s) => s.id)).toEqual(['d', 'b'])
})

test('the tab in the address is read safely: anything unknown means New', () => {
  expect(parseTab('answered')).toBe('answered')
  expect(parseTab('new')).toBe('new')
  expect(parseTab(undefined)).toBe('new')
  expect(parseTab(['answered', 'x'])).toBe('answered')
  expect(parseTab('<script>')).toBe('new')
})
