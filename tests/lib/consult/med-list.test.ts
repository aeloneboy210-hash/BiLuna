import { cleanMedicineList, medicineSnapshot } from '@/lib/consult/med-list'
import type { Medicine } from '@/lib/medicine/logic'

const m = (over: Partial<Medicine>): Medicine => ({
  id: 'a',
  name: 'Napa',
  ingredient: 'Paracetamol',
  strength: '500 mg',
  instructions: '1+0+1',
  times: ['08:00', '21:00'],
  unitsPerDose: 1,
  quantity: 10,
  quantityAt: null,
  prescribedBy: 'Dr. X',
  startedOn: '2026-12-01',
  stoppedOn: null,
  ...over,
})

test('the snapshot holds only current medicines, without quantities or who prescribed them', () => {
  expect(medicineSnapshot([m({}), m({ name: 'Old', stoppedOn: '2026-12-05' })], '2026-12-11')).toEqual([
    { name: 'Napa', strength: '500 mg', ingredient: 'Paracetamol', instructions: '1+0+1', times: ['08:00', '21:00'], since: '2026-12-01' },
  ])
})

test('a stored snapshot is read back safely', () => {
  expect(cleanMedicineList('nope')).toEqual([])
  expect(
    cleanMedicineList([
      { name: 'Napa', times: ['08:00', 'x', 3], since: 'yesterday', instructions: 'a'.repeat(400) },
      { name: '' },
      null,
      { name: { evil: true } },
    ]),
  ).toEqual([{ name: 'Napa', strength: '', ingredient: '', instructions: 'a'.repeat(300), times: ['08:00'], since: '' }])
})
