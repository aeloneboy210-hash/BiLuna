import { MEDICINE_GROUPS, parseMedicineForm, safetyFindings, scheduleForDay, supplyEstimate, type Medicine } from '@/lib/medicine/logic'
import { findingText } from '@/lib/medicine/text'
import { dictionaries } from '@/lib/i18n/dictionaries'
import { BD_BRANDS, GENERICS } from './medicine-list'

/** BiLuna Medicine against a large list of real medicine names: every check must work for every one of them. */

const DAY = '2026-12-11'
let n = 0
const med = (name: string, ingredient: string, over: Partial<Medicine> = {}): Medicine => ({
  id: `m${++n}`,
  name,
  ingredient,
  strength: '',
  instructions: '1+0+1',
  times: ['08:00', '21:00'],
  unitsPerDose: 1,
  quantity: 14,
  quantityAt: '2026-12-10T00:00:00Z',
  prescribedBy: '',
  startedOn: '2026-12-01',
  stoppedOn: null,
  ...over,
})
const form = (o: Record<string, string | string[]>) => ({
  get: (k: string) => (Array.isArray(o[k]) ? (o[k] as string[])[0] : (o[k] ?? null)),
  getAll: (k: string) => (Array.isArray(o[k]) ? (o[k] as string[]) : o[k] ? [o[k] as string] : []),
})
const all: [string, string][] = [...GENERICS.map((g) => [g, g] as [string, string]), ...BD_BRANDS]

test('the list is big', () => {
  expect(GENERICS.length).toBeGreaterThan(400)
  expect(BD_BRANDS.length).toBeGreaterThan(150)
})

test('every medicine can be added, in English or Bangla, with its doctor instruction kept exactly', () => {
  for (const [name, ingredient] of all) {
    const r = parseMedicineForm(form({ name, ingredient, instructions: '১+০+১, খাবারের পরে', times: ['21:00', '08:00'], quantity: '14' }))
    expect(r.ok, name).toBe(true)
    if (r.ok) {
      expect(r.medicine.name).toBe(name)
      expect(r.medicine.instructions).toBe('১+০+১, খাবারের পরে')
    }
  }
})

test("every medicine gets a schedule and a supply estimate", () => {
  for (const [name, ingredient] of all) {
    const m = med(name, ingredient)
    expect(scheduleForDay([m], [], DAY).map((r) => r.slot), name).toEqual(['08:00', '21:00'])
    expect(supplyEstimate(m, []), name).toEqual({ remaining: 14, daysLeft: 7, low: false })
  }
})

test('a whole list of 30 different medicines at once works', () => {
  const list = BD_BRANDS.slice(0, 30).map(([b, g]) => med(b, g))
  expect(scheduleForDay(list, [], DAY)).toHaveLength(60)
  expect(() => safetyFindings(list, 'penicillin, sulfa, dust', DAY)).not.toThrow()
})

test('every brand taken together with its own generic is caught as a double dose', () => {
  for (const [brand, generic] of BD_BRANDS) {
    const f = safetyFindings([med(brand, generic), med(`${generic} (generic)`, generic)], null, DAY)
    expect(f.some((x) => x.kind === 'duplicate'), `${brand} + ${generic}`).toBe(true)
  }
})

test('two brands of the same medicine are caught (Napa + Ace, Seclo + Losectil, Fexo + Telfast …)', () => {
  const byIngredient = new Map<string, string[]>()
  for (const [b, g] of BD_BRANDS) byIngredient.set(g.toLowerCase(), [...(byIngredient.get(g.toLowerCase()) ?? []), b])
  let pairs = 0
  for (const [g, brands] of byIngredient) {
    if (brands.length < 2) continue
    pairs++
    const f = safetyFindings([med(brands[0], g), med(brands[1], g)], null, DAY)
    expect(f.find((x) => x.kind === 'duplicate'), `${brands[0]} + ${brands[1]}`).toBeTruthy()
  }
  expect(pairs).toBeGreaterThan(30)
})

test('combination medicines are caught against a single one (Napa Extra + Napa, Moxaclav + Moxacil)', () => {
  expect(safetyFindings([med('Napa Extra', 'paracetamol + caffeine'), med('Napa', 'paracetamol')], null, DAY)[0]).toMatchObject({ kind: 'duplicate', ingredient: 'paracetamol' })
  expect(safetyFindings([med('Moxaclav', 'amoxicillin + clavulanic acid'), med('Moxacil', 'amoxicillin')], null, DAY)[0]).toMatchObject({ kind: 'duplicate', ingredient: 'amoxicillin' })
  expect(safetyFindings([med('Ultracet', 'tramadol + paracetamol'), med('Napa', 'paracetamol')], null, DAY)[0]).toMatchObject({ kind: 'duplicate', ingredient: 'paracetamol' })
})

test('Bangla-only entries are caught against each other', () => {
  const f = safetyFindings([med('নাপা', 'প্যারাসিটামল'), med('এইস', 'প্যারাসিটামল')], null, DAY)
  expect(f[0]).toMatchObject({ kind: 'duplicate', ingredient: 'প্যারাসিটামল' })
})

test.each([
  ['Seclo', 'omeprazole', 'Maxpro', 'esomeprazole', 'ppis'],
  ['Fexo', 'fexofenadine', 'Alatrol', 'cetirizine', 'antihistamines'],
  ['Naprosyn', 'naproxen', 'Clofenac', 'diclofenac', 'nsaids'],
  ['Ecosprin', 'aspirin', 'Flexi', 'aceclofenac', 'nsaids'],
  ['Osartil', 'losartan', 'Bizoran', 'amlodipine + olmesartan', 'arbs'],
  ['Atova', 'atorvastatin', 'Rosuva', 'rosuvastatin', 'statins'],
  ['Rivotril', 'clonazepam', 'Sedil', 'diazepam', 'benzodiazepines'],
  ['Diamicron', 'gliclazide', 'Secrin', 'glimepiride', 'sulfonylureas'],
  ['Ciprocin', 'ciprofloxacin', 'Levox', 'levofloxacin', 'quinolones'],
  ['Zimax', 'azithromycin', 'Klaricid', 'clarithromycin', 'macrolides'],
  ['Tramadol', 'tramadol', 'Codeine', 'codeine', 'opioids'],
  ['Sertra', 'sertraline', 'Prodep', 'fluoxetine', 'ssris'],
])('two medicines from one group are caught: %s + %s', (a, ia, b, ib, group) => {
  const f = safetyFindings([med(a, ia), med(b, ib)], null, DAY)
  expect(f).toContainEqual({ kind: 'sameGroup', group, medicines: [a, b] })
})

test.each([
  ['penicillin', 'Moxacil', 'amoxicillin', 'penicillins'],
  ['Penicillin', 'Fluclox', 'flucloxacillin', 'penicillins'],
  ['amoxicillin', 'Fluclox', 'flucloxacillin', 'penicillins'],
  ['sulfa drugs', 'Septrin', 'sulfamethoxazole + trimethoprim', 'sulfonamides'],
  ['aspirin', 'Naprosyn', 'naproxen', 'nsaids'],
  ['NSAID', 'Clofenac', 'diclofenac', 'nsaids'],
  ['ciprofloxacin', 'Levox', 'levofloxacin', 'quinolones'],
  ['cephalosporin', 'Cef-3', 'cefixime', 'cephalosporins'],
])('an allergy to %s warns about %s (%s)', (allergy, brand, ingredient, group) => {
  const f = safetyFindings([med(brand, ingredient)], allergy, DAY)
  expect(f.some((x) => (x.kind === 'allergy' || (x.kind === 'allergyGroup' && x.group === group)) && x.medicines.includes(brand)), JSON.stringify(f)).toBe(true)
})

test('every generic in the list is caught when the profile lists it as an allergy', () => {
  for (const [brand, generic] of BD_BRANDS) {
    const first = generic.split('+')[0].trim()
    if (first.length < 3) continue
    const f = safetyFindings([med(brand, generic)], first, DAY)
    expect(f.some((x) => x.kind === 'allergy' && x.medicines.includes(brand)), `${first} → ${brand}`).toBe(true)
  }
})

test('everyday allergies (dust, egg, milk, nuts …) never match any medicine in the list', () => {
  const list = all.map(([b, g]) => med(b, g))
  const everyday = 'dust, pollen, egg, eggs, milk, peanut, nuts, shrimp, prawn, fish, seafood, latex, cat, dog, mould, mold, wheat, gluten, soy, beef, hilsa, brinjal, eggplant, cold weather, perfume, smoke'
  const f = safetyFindings(list, everyday, DAY).filter((x) => x.kind === 'allergy' || x.kind === 'allergyGroup')
  expect(f).toEqual([])
})

test('salts like zinc sulfate or ferrous sulfate are not treated as sulfa medicines', () => {
  const f = safetyFindings([med('Zinc', 'zinc sulfate'), med('Feofol', 'ferrous sulfate + folic acid'), med('Magnesium', 'magnesium sulfate')], 'sulfa', DAY)
  expect(f).toEqual([])
  expect(MEDICINE_GROUPS.statins.member.test('nystatin')).toBe(false)
})

test('every finding reads as a full sentence in English and in Bangla, with no {placeholders} left', () => {
  const list = [...BD_BRANDS.slice(0, 120).map(([b, g]) => med(b, g)), med('Septrin', 'sulfamethoxazole')]
  const f = safetyFindings(list, 'penicillin, aspirin, sulfa', DAY)
  expect(new Set(f.map((x) => x.kind))).toEqual(new Set(['duplicate', 'sameGroup', 'allergy', 'allergyGroup']))
  for (const lang of ['en', 'bn'] as const) {
    for (const x of f) {
      const text = findingText(x, dictionaries[lang].medicine)
      expect(text, text).not.toMatch(/[{}]|undefined/)
    }
  }
})

test('an allergy written in Bangla matches a medicine written in Bangla', () => {
  const f = safetyFindings([med('নাপা', 'প্যারাসিটামল')], 'প্যারাসিটামল, ধুলা', DAY)
  expect(f).toEqual([{ kind: 'allergy', allergy: 'প্যারাসিটামল', medicines: ['নাপা'] }])
})
