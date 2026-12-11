import { BACKUP_KIND, makeBackup, newFromBackup, readBackup } from '@/lib/medicine/backup'
import type { Medicine } from '@/lib/medicine/logic'

const napa: Medicine = {
  id: 'a',
  name: 'Napa',
  ingredient: 'Paracetamol',
  strength: '500 mg',
  instructions: '1+0+1',
  times: ['08:00', '21:00'],
  unitsPerDose: 1,
  quantity: 10,
  quantityAt: '2026-12-10T00:00:00Z',
  prescribedBy: 'Dr. Sample',
  startedOn: '2026-12-01',
  stoppedOn: null,
}

test('a backup round trip keeps the medicine list exactly', () => {
  const file = makeBackup(
    [napa, { ...napa, id: 'b', name: 'Moxacil', stoppedOn: '2026-12-08' }],
    [{ medicineId: 'a', day: '2026-12-10', slot: '08:00', status: 'taken' }],
    [{ id: 'p', medicineId: 'a', item: 'Napa', boughtOn: '2026-12-01', quantity: 10, price: 12, pharmacy: '' }],
    '2026-12-11T06:00:00Z',
  )
  expect(file.doses).toEqual([{ medicine: 'Napa', day: '2026-12-10', time: '08:00', status: 'taken' }])
  const back = readBackup(JSON.stringify(file))!
  expect(back[0]).toEqual({
    name: 'Napa',
    ingredient: 'Paracetamol',
    strength: '500 mg',
    instructions: '1+0+1',
    times: ['08:00', '21:00'],
    unitsPerDose: 1,
    quantity: 10,
    prescribedBy: 'Dr. Sample',
    stopped: false,
  })
  expect(back[1].stopped).toBe(true)
})

test('anything that is not a BiLuna backup is refused', () => {
  expect(readBackup('not json')).toBe(null)
  expect(readBackup('{"kind":"something-else","medicines":[]}')).toBe(null)
  expect(readBackup(`{"kind":"${BACKUP_KIND}"}`)).toBe(null)
})

test('bad entries are skipped, the rest are kept', () => {
  const r = readBackup(
    JSON.stringify({
      kind: BACKUP_KIND,
      medicines: [
        { name: '' },
        { name: 'x'.repeat(81) },
        { name: 'Ok', times: ['08:00', '99:99', 5], unitsPerDose: -3, quantity: 'lots', instructions: { evil: true } },
        { name: 'Fine', times: ['21:00'], unitsPerDose: 2, quantity: 4 },
        'nonsense',
      ],
    }),
  )!
  expect(r.map((m) => m.name)).toEqual(['Fine'])
  expect(r[0]).toMatchObject({ times: ['21:00'], unitsPerDose: 2, quantity: 4 })
})

test('restore skips medicines already in the list and repeats in the file', () => {
  const back = readBackup(JSON.stringify(makeBackup([napa, { ...napa, id: 'b', name: 'Seclo', strength: '20 mg' }], [], [], 'x')))!
  expect(newFromBackup([{ ...napa, name: 'NAPA ' }], [...back, ...back]).map((m) => m.name)).toEqual(['Seclo'])
})
