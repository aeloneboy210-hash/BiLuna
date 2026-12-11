import { compareLists, ingredientOf, parseList } from '@/lib/medicine/compare'
import type { Medicine } from '@/lib/medicine/logic'

const DAY = '2026-12-11'
let n = 0
const med = (name: string, ingredient = ''): Medicine => ({
  id: `m${++n}`,
  name,
  ingredient,
  strength: '',
  instructions: '',
  times: ['08:00'],
  unitsPerDose: 1,
  quantity: null,
  quantityAt: null,
  prescribedBy: '',
  startedOn: '2026-12-01',
  stoppedOn: null,
})

test('reading a pasted list: numbers, bullets and Tab./Cap. are removed', () => {
  expect(parseList('1. Tab. Napa 500 mg 1+0+1\n• Cap. Seclo 20\n২) মোনাস ১০\n\n- x\n Syp. Ambrox')).toEqual([
    'Napa 500 mg 1+0+1',
    'Seclo 20',
    'মোনাস ১০',
    'Ambrox',
  ])
})

test('what a medicine is: typed ingredient, a generic in the name, or the brand list', () => {
  expect(ingredientOf('Napa', 'Paracetamol').ingredients).toEqual(['paracetamol'])
  expect(ingredientOf('Esomeprazole 20 mg').from).toBe('name')
  expect(ingredientOf('Sergel 20').ingredients).toEqual(['esomeprazole'])
  expect(ingredientOf('Zorvanex 40').from).toBe('unknown')
})

describe('comparing my list with another list', () => {
  const mine = [med('Napa', 'Paracetamol'), med('Seclo', 'Omeprazole'), med('Comet', 'Metformin')]

  test('same medicine, same name; same ingredient, different brand; new; missing; unknown', () => {
    const r = compareLists(mine, 'Napa 500\nLosectil 20\nFexo 120\nZorvanex 40', null, DAY)
    expect(r.both).toEqual([
      { mine: 'Napa', theirs: 'Napa 500', ingredients: ['paracetamol'], sameName: true },
      { mine: 'Seclo', theirs: 'Losectil 20', ingredients: ['omeprazole'], sameName: false },
    ])
    expect(r.onlyMine.map((x) => x.name)).toEqual(['Comet'])
    expect(r.onlyTheirs.map((x) => x.name)).toEqual(['Fexo 120'])
    expect(r.unknown).toEqual(['Zorvanex 40'])
  })

  test('a new medicine from the same group as a current one is flagged', () => {
    const r = compareLists([med('Brufen', 'Ibuprofen')], 'Diclofenac 50 mg', null, DAY)
    expect(r.onlyTheirs.map((x) => x.name)).toEqual(['Diclofenac 50 mg'])
    expect(r.concerns.map((c) => c.kind)).toEqual(['sameGroup'])
  })

  test('a new medicine that matches an allergy is flagged', () => {
    const r = compareLists([], 'Amoxicillin 500 mg', 'penicillin', DAY)
    expect(r.concerns.map((c) => c.kind)).toEqual(['allergyGroup'])
  })

  test('an empty paste compares nothing', () => {
    const r = compareLists(mine, '   \n', null, DAY)
    expect(r.both).toEqual([])
    expect(r.onlyMine).toHaveLength(3)
    expect(r.concerns).toEqual([])
  })
})
