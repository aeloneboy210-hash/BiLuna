import type { Medicine } from '@/lib/medicine/logic'
import {
  askError,
  byArea,
  cleanLicence,
  cleanPhone,
  cleanQuestion,
  cleanReg,
  medicineLines,
  needsReply,
  nextMoves,
  parseAnswerForm,
  parsePharmacistApplication,
  parsePharmacyApplication,
  parseRequestForm,
  pharmacistJoinError,
  pharmacyJoinError,
  replyError,
  requestTotal,
  sendError,
  splitDesk,
  parseStockForm,
  stockByPharmacy,
  type DeskQuestion,
} from '@/lib/pharmacy/logic'
import { pharmacyBn, pharmacyEn } from '@/lib/i18n/pharmacy-dict'

const form = (entries: [string, string][]) => {
  const fd = new FormData()
  for (const [k, v] of entries) fd.append(k, v)
  return fd
}
const PH = '00000000-0000-4000-8000-0000000000c1'

const med = (over: Partial<Medicine>): Medicine => ({
  id: 'm1',
  name: 'Napa',
  ingredient: 'Paracetamol',
  strength: '500 mg',
  instructions: '',
  times: ['08:00', '21:00'],
  unitsPerDose: 1,
  quantity: null,
  quantityAt: null,
  prescribedBy: '',
  startedOn: '2026-12-01',
  stoppedOn: null,
  ...over,
})

describe('asking a pharmacist', () => {
  it('tidies a question and refuses too short or too long', () => {
    expect(cleanQuestion('  Can I take   Napa?  ')).toBe('Can I take Napa?')
    expect(cleanQuestion('hi')).toBeNull()
    expect(cleanQuestion('x'.repeat(1001))).toBeNull()
  })

  it('lists only current medicines, with their times', () => {
    const lines = medicineLines([med({}), med({ id: 'm2', name: 'Moxacil', stoppedOn: '2026-12-05' })], '2026-12-11')
    expect(lines).toEqual(['Napa 500 mg · 08:00, 21:00'])
  })

  it('turns database refusals into the screen\'s messages', () => {
    expect(askError('limit')).toBe('limit')
    expect(askError('daily_limit')).toBe('dailyLimit')
    expect(askError('demo_account')).toBe('demoAccount')
    expect(askError('anything else')).toBe('failed')
    expect(replyError('taken')).toBe('taken')
    expect(replyError(undefined)).toBe('failed')
  })

  it('splits the desk: waiting oldest first, mine newest first', () => {
    const q = (id: string, over: Partial<DeskQuestion>): DeskQuestion => ({
      id,
      question: 'q',
      medicines: [],
      lang: 'en',
      status: 'waiting',
      mine: false,
      createdAt: '2026-12-11T10:00:00Z',
      lastAt: '2026-12-11T10:00:00Z',
      messages: [],
      ...over,
    })
    const desk = splitDesk([
      q('w2', { createdAt: '2026-12-11T11:00:00Z' }),
      q('w1', { createdAt: '2026-12-11T09:00:00Z' }),
      q('m1', { mine: true, status: 'open', lastAt: '2026-12-11T08:00:00Z' }),
      q('m2', { mine: true, status: 'open', lastAt: '2026-12-11T12:00:00Z' }),
      q('c1', { mine: true, status: 'closed' }),
    ])
    expect(desk.waiting.map((x) => x.id)).toEqual(['w1', 'w2'])
    expect(desk.mineOpen.map((x) => x.id)).toEqual(['m2', 'm1'])
    expect(desk.mineClosed.map((x) => x.id)).toEqual(['c1'])
  })

  it('knows when the patient is waiting for the pharmacist', () => {
    expect(needsReply({ status: 'waiting', messages: [] })).toBe(true)
    expect(needsReply({ status: 'open', messages: [{ fromPharmacist: true, body: 'x', at: '' }] })).toBe(false)
    expect(needsReply({ status: 'open', messages: [{ fromPharmacist: false, body: 'x', at: '' }] })).toBe(true)
    expect(needsReply({ status: 'closed', messages: [] })).toBe(false)
  })
})

describe('joining', () => {
  it('tidies registration and licence numbers, and phone numbers', () => {
    expect(cleanReg(' a- 1234 ')).toBe('A-1234')
    expect(cleanReg('12 34 5x')).toBeNull()
    expect(cleanLicence('dc 12345')).toBe('DC12345')
    expect(cleanLicence('x')).toBeNull()
    expect(cleanPhone('017-1111 2222')).toBe('01711112222')
    expect(cleanPhone('')).toBeNull()
    expect(cleanPhone('call me')).toBe(false)
  })

  it('checks the pharmacist form', () => {
    expect(parsePharmacistApplication(form([['reg', 'B-777'], ['workplace', 'Tamanna  Pharmacy'], ['languages', 'bn']]))).toEqual({
      ok: true,
      value: { reg: 'B-777', workplace: 'Tamanna Pharmacy', languages: ['bn'] },
    })
    expect(parsePharmacistApplication(form([['reg', 'B-777'], ['workplace', 'X'], ['languages', 'bn']]))).toEqual({ ok: false, error: 'badWorkplace' })
    expect(parsePharmacistApplication(form([['reg', 'B-777'], ['workplace', 'Shop'], ['languages', 'fr']]))).toEqual({ ok: false, error: 'badLanguages' })
    expect(pharmacistJoinError('reg_taken')).toBe('regTaken')
  })

  it('checks the pharmacy form', () => {
    const ok = parsePharmacyApplication(
      form([['name', 'Shifa Pharmacy'], ['area', 'Dhanmondi'], ['address', 'Road 7, Dhanmondi'], ['licence', 'dc 12345'], ['phone', '']]),
    )
    expect(ok).toEqual({ ok: true, value: { name: 'Shifa Pharmacy', area: 'Dhanmondi', address: 'Road 7, Dhanmondi', licence: 'DC12345', phone: null } })
    expect(parsePharmacyApplication(form([['name', 'S'], ['area', 'Dhanmondi'], ['address', 'Road 7'], ['licence', 'DC1234']]))).toEqual({ ok: false, error: 'badName' })
    expect(
      parsePharmacyApplication(form([['name', 'Shop'], ['area', 'Dhanmondi'], ['address', 'Road 7'], ['licence', 'DC1234'], ['phone', 'call me']])),
    ).toEqual({ ok: false, error: 'badPhone' })
    expect(pharmacyJoinError('licence_taken')).toBe('licenceTaken')
  })
})

describe('sending a list to a pharmacy', () => {
  const meds = [
    { id: 'a', label: 'Napa 500 mg' },
    { id: 'b', label: 'Seclo 20 mg' },
  ]

  it('collects ticked medicines and typed lines, skipping empty lines', () => {
    const parsed = parseRequestForm(
      form([
        ['pharmacy', PH],
        ['pick', 'a'],
        ['amount-a', '10 tablets'],
        ['amount-b', '14'],
        ['extra-name-0', 'Oral saline'],
        ['extra-amount-0', '5 packets'],
        ['extra-name-1', ''],
        ['extra-amount-1', ''],
        ['note', ' after 6 pm '],
      ]),
      meds,
    )
    expect(parsed).toEqual({
      ok: true,
      pharmacy: PH,
      items: [
        { name: 'Napa 500 mg', amount: '10 tablets' },
        { name: 'Oral saline', amount: '5 packets' },
      ],
      note: 'after 6 pm',
    })
  })

  it('needs a pharmacy, at least one line, and an amount on every line', () => {
    expect(parseRequestForm(form([['pick', 'a'], ['amount-a', '1']]), meds)).toEqual({ ok: false, error: 'noPharmacy' })
    expect(parseRequestForm(form([['pharmacy', PH]]), meds)).toEqual({ ok: false, error: 'noItems' })
    expect(parseRequestForm(form([['pharmacy', PH], ['pick', 'a']]), meds)).toEqual({ ok: false, error: 'badItem' })
    expect(parseRequestForm(form([['pharmacy', PH], ['extra-name-0', 'Napa']]), meds)).toEqual({ ok: false, error: 'badItem' })
    expect(sendError('own_pharmacy')).toBe('ownPharmacy')
  })

  it("reads the pharmacy's answers, price only for what it has", () => {
    const items = [{ id: 1 }, { id: 2 }]
    expect(parseAnswerForm(form([['answer-1', 'have'], ['price-1', '12.5'], ['answer-2', 'no'], ['price-2', '99']]), items)).toEqual({
      ok: true,
      answers: [
        { id: 1, answer: 'have', price: 12.5 },
        { id: 2, answer: 'no', price: null },
      ],
    })
    expect(parseAnswerForm(form([['answer-1', 'have']]), items)).toEqual({ ok: false, error: 'notAll' })
    expect(parseAnswerForm(form([['answer-1', 'have'], ['price-1', 'cheap'], ['answer-2', 'no']]), items)).toEqual({ ok: false, error: 'badPrice' })
  })

  it('totals only what the pharmacy has and priced', () => {
    expect(
      requestTotal([
        { id: 1, name: 'a', amount: '1', answer: 'have', price: 12.5 },
        { id: 2, name: 'b', amount: '1', answer: 'no', price: null },
        { id: 3, name: 'c', amount: '1', answer: 'have', price: 30 },
      ]),
    ).toBe(42.5)
    expect(requestTotal([{ id: 1, name: 'a', amount: '1', answer: null, price: null }])).toBeNull()
  })

  it('allows only the same moves as the database', () => {
    expect(nextMoves('sent')).toEqual(['answer', 'declined'])
    expect(nextMoves('answered')).toEqual(['answer', 'ready', 'declined'])
    expect(nextMoves('ready')).toEqual(['collected', 'declined'])
    expect(nextMoves('collected')).toEqual([])
    expect(nextMoves('cancelled')).toEqual([])
  })

  it('groups pharmacies by area in the given order, never re-ranked', () => {
    const list = [
      { id: '1', name: 'B', area: 'Banani', address: 'x', phone: null },
      { id: '2', name: 'A', area: 'Banani', address: 'x', phone: null },
      { id: '3', name: 'C', area: 'Dhanmondi', address: 'x', phone: null },
    ]
    expect(byArea(list).map(([area, ps]) => [area, ps.map((p) => p.id)])).toEqual([
      ['Banani', ['1', '2']],
      ['Dhanmondi', ['3']],
    ])
  })
})

describe('stock lists', () => {
  it('reads the stock form', () => {
    expect(parseStockForm(form([['name', ' Napa  500 mg '], ['unit', 'strip of 10'], ['price', '1,250'], ['inStock', 'on']]))).toEqual({
      ok: true,
      value: { name: 'Napa 500 mg', unit: 'strip of 10', price: 1250, inStock: true },
    })
    expect(parseStockForm(form([['name', 'Napa'], ['price', '']]))).toEqual({ ok: true, value: { name: 'Napa', unit: null, price: null, inStock: false } })
    expect(parseStockForm(form([['name', 'N']]))).toEqual({ ok: false, error: 'badName' })
    expect(parseStockForm(form([['name', 'Napa'], ['price', 'cheap']]))).toEqual({ ok: false, error: 'badPrice' })
    expect(parseStockForm(form([['name', 'Napa'], ['unit', 'x'.repeat(41)]]))).toEqual({ ok: false, error: 'badUnit' })
  })

  it('groups results by pharmacy in the order given', () => {
    const ph = (id: string) => ({ id, name: id, area: 'A', address: 'x', phone: null })
    const hit = (p: string, name: string) => ({ pharmacy: ph(p), name, unit: null, price: null, inStock: true, updatedAt: '' })
    expect(stockByPharmacy([hit('b', 'Napa'), hit('a', 'Napa'), hit('b', 'Napa Extra')]).map((g) => [g.pharmacy.id, g.items.length])).toEqual([
      ['b', 2],
      ['a', 1],
    ])
  })
})

describe('words', () => {
  const keys = (o: object, prefix = ''): string[] =>
    Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]))

  it('every English line has a Bangla line, none empty', () => {
    expect(keys(pharmacyBn).sort()).toEqual(keys(pharmacyEn).sort())
    const values = (o: object): string[] => Object.values(o).flatMap((v) => (v && typeof v === 'object' ? values(v) : [String(v)]))
    expect(values(pharmacyBn).every((v) => v.trim().length > 0)).toBe(true)
  })

  it('never ranks and never promises what BiLuna does not do', () => {
    const all = JSON.stringify(pharmacyEn).toLowerCase()
    expect(all).not.toMatch(/\bbest\b|\btop[- ]rated\b|\bcheapest\b/)
    expect(pharmacyEn.stock.notOfficial).toMatch(/not official/)
    expect(pharmacyEn.send.status.sent).toBe('Requested, not confirmed')
    expect(pharmacyEn.send.rule).toMatch(/No payment or delivery/)
  })
})
