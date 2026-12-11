vi.mock('server-only', () => ({}))
import { addDays, parseRx, patternToSchedule, toDrafts } from '@/lib/medicine/prescription'

describe('dose patterns into times of day', () => {
  test.each([
    ['1+0+1', ['08:00', '21:00'], 1],
    ['1 + 1 + 1', ['08:00', '14:00', '21:00'], 1],
    ['0+0+1', ['21:00'], 1],
    ['1+0+0', ['08:00'], 1],
    ['0+1+0', ['14:00'], 1],
    ['১+০+১', ['08:00', '21:00'], 1],
    ['1-0-1', ['08:00', '21:00'], 1],
    ['2+0+2', ['08:00', '21:00'], 2],
    ['½+0+½', ['08:00', '21:00'], 0.5],
    ['1/2+0+1/2', ['08:00', '21:00'], 0.5],
    ['1+1+1+1', ['08:00', '12:00', '17:00', '22:00'], 1],
    ['OD', ['08:00'], null],
    ['BD', ['08:00', '21:00'], null],
    ['bid', ['08:00', '21:00'], null],
    ['TDS', ['08:00', '14:00', '21:00'], null],
    ['QDS', ['08:00', '12:00', '17:00', '22:00'], null],
    ['HS', ['22:00'], null],
    ['at night', ['21:00'], null],
  ])('%s', (pattern, times, units) => {
    const s = patternToSchedule(pattern)
    expect(s.times).toEqual(times)
    expect(s.unitsPerDose).toBe(units)
    expect(s.asNeeded).toBe(false)
  })
  test('when needed means no fixed times', () => {
    for (const p of ['SOS', 'PRN', 'as needed', 'when needed for pain', 'প্রয়োজনে']) {
      expect(patternToSchedule(p)).toEqual({ times: [], unitsPerDose: null, asNeeded: true, mixed: false })
    }
  })
  test('different amounts at different times are kept, but flagged for checking', () => {
    expect(patternToSchedule('2+0+1')).toEqual({ times: ['08:00', '21:00'], unitsPerDose: null, asNeeded: false, mixed: true })
  })
  test('a pattern BiLuna does not understand gives no times', () => {
    expect(patternToSchedule('as directed').times).toEqual([])
  })
})

test('reading the AI answer: broken or not a prescription', () => {
  expect(parseRx('no json here')).toBe(null)
  expect(parseRx('{"isPrescription": false}')).toEqual({ isPrescription: false, doctor: '', items: [] })
})

test('reading the AI answer: items cleaned, at most 15, unknown clarity becomes unsure', () => {
  const r = parseRx(
    'Here: ```json\n' +
      JSON.stringify({
        isPrescription: true,
        doctor: 'Dr. Karim',
        medicines: [
          { name: 'Napa', strength: '500mg', form: 'Tab', pattern: '1+1+1', instructions: 'p/c', days: 5, clarity: 'clear', genericWritten: '' },
          { name: 'Monas', strength: '10mg', pattern: '0+0+1', days: '14', clarity: 'maybe', alternative: 'Monast' },
          { name: '', clarity: 'unreadable' },
          'junk',
        ],
      }) +
      '\n```',
  )!
  expect(r.doctor).toBe('Dr. Karim')
  expect(r.items).toHaveLength(3)
  expect(r.items[0]).toMatchObject({ name: 'Napa', strength: '500mg', form: 'Tab', pattern: '1+1+1', days: 5, clarity: 'clear' })
  expect(r.items[1]).toMatchObject({ days: 14, clarity: 'unsure', alternative: 'Monast' })
  expect(r.items[2]).toMatchObject({ name: '', clarity: 'unreadable' })
})

describe('drafts the patient only has to check and save', () => {
  const today = '2026-12-11'
  const rx = parseRx(
    JSON.stringify({
      isPrescription: true,
      doctor: 'Dr. Karim',
      medicines: [
        { name: 'Napa', strength: '500 mg', form: 'Tab', pattern: '1+1+1', instructions: 'p/c', days: 5, clarity: 'clear' },
        { name: 'Paracetamol', strength: '500 mg', pattern: 'BD', instructions: 'after meals', days: null, clarity: 'clear' },
        { name: 'Zorvanex', strength: '40 mg', pattern: '1+0+0', days: 7, clarity: 'clear' },
        { name: 'Monas', strength: '10 mg', pattern: '0+0+1', days: 14, clarity: 'unsure', alternative: 'Monast' },
        { name: 'Ace', strength: '', pattern: 'SOS', instructions: 'for fever', clarity: 'clear' },
        { name: '', pattern: '', clarity: 'unreadable', line: '4' },
      ],
    }),
  )!
  const drafts = toDrafts(rx, today)

  test('a clear line becomes a ready medicine with times, ingredient from the checked brand list, and an end date', () => {
    expect(drafts[0]).toMatchObject({
      include: true,
      name: 'Napa',
      ingredient: 'paracetamol',
      strength: '500 mg',
      instructions: 'Tab · 1+1+1 · p/c · 5 days',
      times: ['08:00', '14:00', '21:00'],
      unitsPerDose: 1,
      prescribedBy: 'Dr. Karim',
      endsOn: '2026-12-16',
      checks: [],
    })
  })
  test('a generic name written on the prescription is its own ingredient; no days, no end date', () => {
    expect(drafts[1]).toMatchObject({ include: true, ingredient: 'paracetamol', times: ['08:00', '21:00'], unitsPerDose: 1, endsOn: null })
  })
  test('an unknown name is kept as written, with no ingredient guessed', () => {
    expect(drafts[2]).toMatchObject({ include: true, ingredient: '', checks: ['unknownName'] })
  })
  test('an unsure line is not ticked and asks the patient to check the strip', () => {
    expect(drafts[3]).toMatchObject({ include: false, checks: ['unsureName'], alternative: 'Monast' })
  })
  test('when-needed medicines have no reminder times and say so', () => {
    expect(drafts[4]).toMatchObject({ include: true, times: [], checks: ['asNeeded'] })
  })
  test('an unreadable line is left out of the drafts and counted', () => {
    expect(drafts).toHaveLength(5)
    expect(rx.items.filter((i) => i.clarity === 'unreadable')).toHaveLength(1)
  })
})

test('a name with unread letters is unreadable, never a guess', () => {
  const r = parseRx(
    JSON.stringify({
      isPrescription: true,
      medicines: [
        { name: 'Azithr???in 5?? mg', strength: '5?? mg', pattern: '1+0+0', days: 7, clarity: 'unsure', alternative: 'Azithromycin 500 mg' },
        { name: 'unclear', clarity: 'unsure' },
        { name: 'Sec...', clarity: 'unsure' },
      ],
    }),
  )!
  expect(r.items.map((i) => i.clarity)).toEqual(['unreadable', 'unreadable', 'unreadable'])
  expect(toDrafts(r, '2026-12-11')).toEqual([])
})

test('adding days to a date', () => {
  expect(addDays('2026-12-11', 5)).toBe('2026-12-16')
  expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
})

describe('the AI read', () => {
  const file = { name: 'rx.jpg', mediaType: 'image/jpeg', data: '/9j/4AAQ' }

  test('passes the file and returns what it read', async () => {
    const { readPrescription } = await import('@/lib/medicine/read-prescription')
    let sent: unknown = null
    const r = await readPrescription(file, {
      generate: async ({ messages }) => {
        sent = messages[0].content
        return { text: '{"isPrescription": true, "doctor": "", "medicines": [{"name": "Napa", "pattern": "1+0+1", "clarity": "clear"}]}' }
      },
    })
    expect(JSON.stringify(sent)).toContain('"type":"file"')
    expect(r.ok && r.rx.items[0].name).toBe('Napa')
  })
  test('not a prescription, broken answers and failures', async () => {
    const { readPrescription } = await import('@/lib/medicine/read-prescription')
    expect(await readPrescription(file, { generate: async () => ({ text: '{"isPrescription": false}' }) })).toEqual({ ok: false, error: 'notRx' })
    expect(await readPrescription(file, { generate: async () => ({ text: 'sorry' }) })).toEqual({ ok: false, error: 'error' })
    expect(
      await readPrescription(file, {
        generate: async () => {
          throw new Error('down')
        },
      }),
    ).toEqual({ ok: false, error: 'error' })
  })
})
