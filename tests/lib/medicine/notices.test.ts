import type { DoseLog, Medicine, ScheduleRow } from '@/lib/medicine/logic'
import { notices, reminderSuggestions, upcomingReminders } from '@/lib/medicine/notices'

const row = (name: string, slot: string, status: ScheduleRow['status'] = null): ScheduleRow => ({
  medicineId: name,
  name,
  strength: '500 mg',
  instructions: '',
  slot,
  status,
})

describe('notification center', () => {
  const schedule = [row('Seclo', '07:30', 'taken'), row('Napa', '08:00'), row('Fexo', '10:00'), row('Monas', '12:00', 'later'), row('Napa', '21:00')]

  test('due now, missed, put off for later, in that order of urgency', () => {
    expect(notices(schedule, [], 0, '10:15')).toEqual([
      { kind: 'due', name: 'Fexo', slot: '10:00' },
      { kind: 'missed', name: 'Napa', slot: '08:00' },
      { kind: 'later', name: 'Monas', slot: '12:00' },
    ])
  })
  test('a dose is due from 30 minutes before; it is not yet missed an hour after', () => {
    expect(notices([row('Napa', '21:00')], [], 0, '20:30')).toEqual([{ kind: 'due', name: 'Napa', slot: '21:00' }])
    expect(notices([row('Napa', '21:00')], [], 0, '20:29')).toEqual([])
    expect(notices([row('Napa', '21:00')], [], 0, '22:00')).toEqual([{ kind: 'due', name: 'Napa', slot: '21:00' }])
    expect(notices([row('Napa', '21:00')], [], 0, '22:01')).toEqual([{ kind: 'missed', name: 'Napa', slot: '21:00' }])
  })
  test('supply and safety', () => {
    expect(
      notices(
        [],
        [
          { name: 'Napa', supply: { remaining: 4, daysLeft: 2, low: true } },
          { name: 'Seclo', supply: { remaining: 0, daysLeft: 0, low: true } },
          { name: 'Fexo', supply: { remaining: 30, daysLeft: 30, low: false } },
          { name: 'Ace', supply: null },
        ],
        2,
        '09:00',
      ),
    ).toEqual([
      { kind: 'empty', name: 'Seclo' },
      { kind: 'low', name: 'Napa', days: 2 },
      { kind: 'safety', count: 2 },
    ])
  })
})

test('browser reminders only for doses still to come today', () => {
  expect(upcomingReminders([row('Napa', '08:00'), row('Napa', '21:00'), row('Fexo', '22:00', 'taken')], '20:00')).toEqual([
    { name: 'Napa 500 mg', slot: '21:00', inMinutes: 60 },
  ])
})

describe('reminder suggestions', () => {
  const m = { id: 'a', name: 'Napa', times: ['08:00', '21:00'], stoppedOn: null } as Medicine
  const log = (day: string, slot: string, status: DoseLog['status']): DoseLog => ({ medicineId: 'a', day, slot, status })

  test('a time missed or skipped twice in a week', () => {
    const logs = [log('2026-12-10', '21:00', 'missed'), log('2026-12-08', '21:00', 'skipped'), log('2026-12-09', '08:00', 'missed')]
    expect(reminderSuggestions([m], logs, '2026-12-05')).toEqual([{ name: 'Napa', slot: '21:00', missed: 2, later: 0 }])
  })
  test('put off three times', () => {
    const logs = ['2026-12-08', '2026-12-09', '2026-12-10'].map((d) => log(d, '08:00', 'later'))
    expect(reminderSuggestions([m], logs, '2026-12-05')).toEqual([{ name: 'Napa', slot: '08:00', missed: 0, later: 3 }])
  })
  test('older records and stopped medicines do not count', () => {
    const logs = [log('2026-12-01', '21:00', 'missed'), log('2026-12-02', '21:00', 'missed')]
    expect(reminderSuggestions([m], logs, '2026-12-05')).toEqual([])
    expect(reminderSuggestions([{ ...m, stoppedOn: '2026-12-10' }], [log('2026-12-09', '21:00', 'missed'), log('2026-12-08', '21:00', 'missed')], '2026-12-05')).toEqual([])
  })
})
