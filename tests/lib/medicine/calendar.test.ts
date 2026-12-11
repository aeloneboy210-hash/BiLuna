import { alarmCount, medicineCalendar } from '@/lib/medicine/calendar'
import type { Medicine } from '@/lib/medicine/logic'

const med = (over: Partial<Medicine>): Medicine => ({
  id: 'm1',
  name: 'Napa',
  ingredient: 'Paracetamol',
  strength: '500 mg',
  instructions: '1+0+1, after meal',
  times: ['08:00', '21:00'],
  unitsPerDose: 1,
  quantity: null,
  quantityAt: null,
  prescribedBy: '',
  startedOn: '2026-12-01',
  stoppedOn: null,
  ...over,
})
const text = { title: (n: string) => `Medicine time: ${n}`, note: 'From BiLuna. Follow your prescription.' }
const NOW = new Date('2026-12-11T09:00:00Z')

test('one daily event with an alarm per dose time, in UTC (Dhaka is UTC+6)', () => {
  const ics = medicineCalendar([med({})], '2026-12-11', NOW, text)
  expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2)
  expect(ics).toContain('DTSTART:20261211T020000Z')
  expect(ics).toContain('DTSTART:20261211T150000Z')
  expect(ics).toContain('RRULE:FREQ=DAILY\r\n')
  expect(ics).toContain('UID:m1-0800@biluna.vercel.app')
  expect(ics).toContain('SUMMARY:Medicine time: Napa 500 mg')
  // Commas in the doctor's words are escaped, as the format needs.
  expect(ics).toContain('DESCRIPTION:1+0+1\\, after meal\\nFrom BiLuna. Follow your prescription.')
  expect(ics).toContain('TRIGGER:PT0M')
})

test('a course ends on its last day; stopped and future medicines', () => {
  const ics = medicineCalendar(
    [med({ stoppedOn: '2026-12-16', times: ['08:00'] }), med({ id: 'm2', stoppedOn: '2026-12-10' }), med({ id: 'm3', startedOn: '2026-12-20', times: ['22:00'] })],
    '2026-12-11',
    NOW,
    text,
  )
  expect(ics).toContain('RRULE:FREQ=DAILY;UNTIL=20261215T020000Z')
  expect(ics).not.toContain('UID:m2-')
  expect(ics).toContain('DTSTART:20261220T160000Z')
})

test('long Bangla lines are folded without breaking a letter', () => {
  const ics = medicineCalendar([med({ instructions: 'খাবারের পরে একটি করে, সকালে ও রাতে, সাত দিন ধরে নিয়মিত খেতে হবে' })], '2026-12-11', NOW, text)
  const enc = new TextEncoder()
  for (const line of ics.split('\r\n')) expect(enc.encode(line).length).toBeLessThanOrEqual(75)
  expect(ics.replace(/\r\n /g, '')).toContain('খাবারের পরে একটি করে\\, সকালে ও রাতে')
})

test('alarm count', () => {
  expect(alarmCount([med({}), med({ id: 'b', times: [] }), med({ id: 'c', stoppedOn: '2026-12-01' })], '2026-12-11')).toBe(2)
})
