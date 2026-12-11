import { monthlyEstimate, monthTotals, parsePurchaseForm, taka, type Purchase } from '@/lib/medicine/costs'
import type { Medicine } from '@/lib/medicine/logic'

const TODAY = '2026-12-11'
const form = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null })
const ID = '00000000-0000-4000-8000-000000000001'

describe('reading the purchase form', () => {
  test('a full purchase, adding to supply', () => {
    const r = parsePurchaseForm(form({ medicineId: ID, item: ' Napa ', boughtOn: '2026-12-10', quantity: '10', price: '12.505', pharmacy: 'Lazz', addToSupply: 'on' }), TODAY)
    expect(r).toEqual({
      ok: true,
      purchase: { medicineId: ID, item: 'Napa', boughtOn: '2026-12-10', quantity: 10, price: 12.51, pharmacy: 'Lazz' },
      addToSupply: true,
    })
  })
  test('no date means today; no quantity means it cannot add to supply', () => {
    const r = parsePurchaseForm(form({ item: 'Saline', price: '35', addToSupply: 'on' }), TODAY)
    expect(r.ok && r.purchase.boughtOn).toBe(TODAY)
    expect(r.ok && r.addToSupply).toBe(false)
  })
  test.each([
    [{ item: '', price: '10' }],
    [{ item: 'x', price: '' }],
    [{ item: 'x', price: '-1' }],
    [{ item: 'x', price: 'abc' }],
    [{ item: 'x', price: '10', boughtOn: '2026-12-12' }],
    [{ item: 'x', price: '10', boughtOn: '2024-01-01' }],
    [{ item: 'x', price: '10', quantity: '0' }],
    [{ item: 'x'.repeat(81), price: '10' }],
    [{ item: 'x', price: '10', medicineId: 'not-an-id' }],
  ])('refuses a bad value %#', (o) => expect(parsePurchaseForm(form(o), TODAY).ok).toBe(false))
})

const p = (over: Partial<Purchase>): Purchase => ({ id: 'p', medicineId: null, item: 'x', boughtOn: TODAY, quantity: null, price: 0, pharmacy: '', ...over })

test('month totals, newest month first', () => {
  expect(
    monthTotals([p({ price: 10.1 }), p({ price: 20.2 }), p({ boughtOn: '2026-11-30', price: 5 })]),
  ).toEqual([
    { month: '2026-12', total: 30.3, count: 2 },
    { month: '2026-11', total: 5, count: 1 },
  ])
  expect(monthTotals([])).toEqual([])
})

test('monthly cost estimate uses the latest priced purchase of each medicine', () => {
  const med = (id: string, name: string, times: string[], unitsPerDose = 1) =>
    ({ id, name, times, unitsPerDose }) as Medicine
  const r = monthlyEstimate(
    [med('a', 'Napa', ['08:00', '21:00']), med('b', 'Seclo', ['07:30']), med('c', 'Saline', [])],
    [
      p({ medicineId: 'a', quantity: 10, price: 20, boughtOn: '2026-12-01' }),
      p({ medicineId: 'a', quantity: 10, price: 12, boughtOn: '2026-12-10' }),
      p({ medicineId: 'c', quantity: 1, price: 35 }),
    ],
  )
  // Napa: 1.2 taka a tablet x 2 a day x 30 days = 72
  expect(r).toEqual({ total: 72, estimated: ['Napa'], missing: ['Seclo', 'Saline'] })
})

test('taka in both languages', () => {
  expect(taka(1250.5, 'en')).toBe('৳1,250.5')
  expect(taka(72, 'bn')).toBe('৳৭২')
})
