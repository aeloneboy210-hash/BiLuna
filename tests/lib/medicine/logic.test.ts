import {
  adherence,
  authenticityCheck,
  dhakaDay,
  dhakaTime,
  nextDose,
  parseMedicineForm,
  safetyFindings,
  scheduleForDay,
  supplyEstimate,
  type Medicine,
} from '@/lib/medicine/logic'

const med = (over: Partial<Medicine> = {}): Medicine => ({
  id: 'm1',
  name: 'Napa',
  ingredient: 'Paracetamol',
  strength: '500 mg',
  instructions: '1+0+1 after meal',
  times: ['08:00', '21:00'],
  unitsPerDose: 1,
  quantity: 20,
  quantityAt: '2026-12-10T02:00:00Z',
  prescribedBy: '',
  startedOn: '2026-12-01',
  stoppedOn: null,
  ...over,
})

const form = (o: Record<string, string | string[]>) => ({
  get: (k: string) => (Array.isArray(o[k]) ? (o[k] as string[])[0] : (o[k] ?? null)),
  getAll: (k: string) => (Array.isArray(o[k]) ? (o[k] as string[]) : o[k] ? [o[k] as string] : []),
})

describe('reading the add-medicine form', () => {
  test('keeps the doctor instruction exactly and tidies times', () => {
    const r = parseMedicineForm(form({ name: ' Napa ', instructions: '  1+0+1 after meal ', times: ['21:00', '08:00', '08:00'], unitsPerDose: '1', quantity: '20' }))
    expect(r.ok && r.medicine).toMatchObject({ name: 'Napa', instructions: '1+0+1 after meal', times: ['08:00', '21:00'], unitsPerDose: 1, quantity: 20 })
  })
  test.each([
    [{ name: '' }],
    [{ name: 'x'.repeat(81) }],
    [{ name: 'Napa', times: ['25:00'] }],
    [{ name: 'Napa', times: ['1', '2', '3', '4', '5', '6', '7'].map((h) => `0${h}:00`) }],
    [{ name: 'Napa', quantity: '-1' }],
    [{ name: 'Napa', unitsPerDose: '0' }],
    [{ name: 'Napa', instructions: 'x'.repeat(301) }],
  ])('refuses a bad value %#', (o) => expect(parseMedicineForm(form(o as Record<string, string | string[]>)).ok).toBe(false))
  test('an empty quantity means "not recorded"', () => {
    const r = parseMedicineForm(form({ name: 'Napa', quantity: '' }))
    expect(r.ok && r.medicine.quantity).toBe(null)
  })
})

describe("today's schedule", () => {
  test('lists active medicines by time with any recorded status', () => {
    const rows = scheduleForDay([med(), med({ id: 'm2', name: 'Seclo', times: ['07:30'] })], [{ medicineId: 'm1', day: '2026-12-11', slot: '08:00', status: 'taken' }], '2026-12-11')
    expect(rows.map((r) => [r.name, r.slot, r.status])).toEqual([
      ['Seclo', '07:30', null],
      ['Napa', '08:00', 'taken'],
      ['Napa', '21:00', null],
    ])
  })
  test('leaves out stopped and not-yet-started medicines', () => {
    const rows = scheduleForDay([med({ stoppedOn: '2026-12-10' }), med({ id: 'm3', startedOn: '2026-12-20' })], [], '2026-12-11')
    expect(rows).toEqual([])
  })
})

describe('supply estimate', () => {
  test('counts down by doses marked taken since the quantity was entered', () => {
    const logs = [
      { medicineId: 'm1', day: '2026-12-10', slot: '21:00', status: 'taken' as const },
      { medicineId: 'm1', day: '2026-12-11', slot: '08:00', status: 'taken' as const },
      { medicineId: 'm1', day: '2026-12-11', slot: '21:00', status: 'missed' as const },
      { medicineId: 'm1', day: '2026-12-09', slot: '08:00', status: 'taken' as const },
    ]
    expect(supplyEstimate(med(), logs)).toEqual({ remaining: 18, daysLeft: 9, low: false })
  })
  test('is low at 3 days or fewer, and empty when nothing is left', () => {
    expect(supplyEstimate(med({ quantity: 6 }), [])).toEqual({ remaining: 6, daysLeft: 3, low: true })
    expect(supplyEstimate(med({ quantity: 1, unitsPerDose: 2 }), [])).toEqual({ remaining: 1, daysLeft: 0, low: true })
  })
  test('says nothing without a quantity or without dose times', () => {
    expect(supplyEstimate(med({ quantity: null }), [])).toBe(null)
    expect(supplyEstimate(med({ times: [] }), [])).toEqual({ remaining: 20, daysLeft: null, low: false })
  })
})

test('adherence counts what the person recorded', () => {
  const a = adherence([
    { medicineId: 'm1', day: '2026-12-11', slot: '08:00', status: 'taken' },
    { medicineId: 'm1', day: '2026-12-10', slot: '08:00', status: 'taken' },
    { medicineId: 'm1', day: '2026-12-10', slot: '21:00', status: 'missed' },
    { medicineId: 'm1', day: '2026-12-09', slot: '21:00', status: 'skipped' },
    { medicineId: 'm1', day: '2026-12-09', slot: '08:00', status: 'later' },
  ])
  expect(a).toEqual({ taken: 2, missed: 1, skipped: 1, later: 1, percent: 50 })
  expect(adherence([]).percent).toBe(null)
})

describe('safety check', () => {
  test('finds the same active ingredient in two medicines, ignoring case and spaces', () => {
    const f = safetyFindings([med(), med({ id: 'm2', name: 'Ace', ingredient: ' paracetamol ' })], null)
    expect(f).toEqual([{ kind: 'duplicate', ingredient: 'paracetamol', medicines: ['Napa', 'Ace'] }])
  })
  test('looks inside combination medicines', () => {
    const f = safetyFindings([med(), med({ id: 'm2', name: 'Napa Extra', ingredient: 'Paracetamol + Caffeine' })], null)
    expect(f.map((x) => x.kind)).toEqual(['duplicate'])
  })
  test('matches a profile allergy against a name or ingredient', () => {
    const f = safetyFindings([med({ name: 'Moxacil', ingredient: 'Amoxicillin' })], 'amoxicillin, dust')
    expect(f).toEqual([{ kind: 'allergy', allergy: 'amoxicillin', medicines: ['Moxacil'] }])
  })
  test('ignores stopped medicines and very short allergy words', () => {
    expect(safetyFindings([med(), med({ id: 'm2', stoppedOn: '2026-12-02' })], 'no, na')).toEqual([])
  })
})

describe('authenticity check', () => {
  const today = '2026-12-11'
  test('never says "verified": with no official database, the answer is "verification unavailable"', () => {
    const r = authenticityCheck({ regNo: '123-456-789', batch: 'B12', expiry: '2027-06', concerns: [] }, today)
    expect(r.status).toBe('unavailable')
    expect(r.notes).toEqual([])
  })
  test('an expired pack or a packaging worry is potentially suspicious', () => {
    expect(authenticityCheck({ regNo: '1', batch: 'B', expiry: '2026-11', concerns: [] }, today)).toEqual({ status: 'suspicious', notes: ['expired'] })
    expect(authenticityCheck({ regNo: '1', batch: 'B', expiry: '2027-01', concerns: ['seal'] }, today).status).toBe('suspicious')
  })
  test('lists missing details', () => {
    expect(authenticityCheck({ regNo: '', batch: '', expiry: '', concerns: [] }, today).notes).toEqual(['noRegNo', 'noBatch', 'noExpiry'])
  })
  test('this month is not expired yet', () => {
    expect(authenticityCheck({ regNo: '1', batch: 'B', expiry: '2026-12', concerns: [] }, today).status).toBe('unavailable')
  })
})

test('the day in Dhaka', () => {
  expect(dhakaDay(new Date('2026-12-10T19:00:00Z'))).toBe('2026-12-11')
  expect(dhakaDay(new Date('2026-12-10T17:00:00Z'))).toBe('2026-12-10')
})

test('a medicine stopped today is no longer on today\'s schedule or in the safety check', () => {
  expect(scheduleForDay([med({ stoppedOn: '2026-12-11' })], [], '2026-12-11')).toEqual([])
  expect(safetyFindings([med(), med({ id: 'm2', name: 'Ace', stoppedOn: '2026-12-11' })], null, '2026-12-11')).toEqual([])
})

test('the next dose reminder', () => {
  const rows = scheduleForDay([med()], [{ medicineId: 'm1', day: '2026-12-11', slot: '08:00', status: 'later' }], '2026-12-11')
  expect(nextDose(rows, '10:00')?.slot).toBe('21:00')
  expect(nextDose(rows, '22:00')?.slot).toBe('08:00')
  expect(nextDose([], '10:00')).toBe(null)
  expect(dhakaTime(new Date('2026-12-11T03:30:00Z'))).toBe('09:30')
})
