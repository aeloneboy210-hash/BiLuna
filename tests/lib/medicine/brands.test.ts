import { BRAND_FACTS, brandNote, brandsIn, unknownNames } from '@/lib/medicine/brands'

test('finds brands in English, Bangla and Banglish questions', () => {
  expect(brandsIn('What is Comet 500 for?')).toEqual([{ brand: 'Comet', ingredient: 'metformin' }])
  expect(brandsIn('সারজেল কি অ্যান্টিবায়োটিক?')).toEqual([{ brand: 'Sergel', ingredient: 'esomeprazole' }])
  expect(brandsIn('maxpro 20 ki kaje lage')).toEqual([{ brand: 'Maxpro', ingredient: 'esomeprazole' }])
  expect(brandsIn('Can I take Napa and Ace together?').map((b) => b.brand)).toEqual(['Napa', 'Ace'])
})

test('"Napa Extra" is one brand, not Napa as well', () => {
  expect(brandsIn('napa extra kotota khabo')).toEqual([{ brand: 'Napa Extra', ingredient: 'paracetamol + caffeine' }])
})

test('ordinary words are not brands', () => {
  expect(brandsIn('I have an ace of spades and a comet tail? no: my face hurts, napalm, seclusion, fexofenadine')).toEqual([
    { brand: 'Ace', ingredient: 'paracetamol' },
    { brand: 'Comet', ingredient: 'metformin' },
  ])
  expect(brandsIn('আমার মাথা ব্যথা, নাপাক কিছু খাইনি')).toEqual([])
})

test('the note for the AI names each brand once with its checked ingredient', () => {
  expect(brandNote('What is Comet 500 for?')).toContain('Comet = metformin')
  expect(brandNote('I have a headache')).toBe('')
})

test('every brand in the list has a Bangla spelling and a generic name', () => {
  for (const [brand, others, ingredient] of BRAND_FACTS) {
    expect(others.some((o) => /[ঀ-৿]/.test(o)), brand).toBe(true)
    expect(ingredient, brand).toMatch(/^[a-z0-9 +-]+$/)
  }
})

describe('names BiLuna cannot identify', () => {
  test.each([
    ['What is Zorvanex 40 mg used for?', ['Zorvanex']],
    ['ক্লোরিভাক্স ট্যাবলেট কিসের জন্য?', ['ক্লোরিভাক্স']],
    ['zorvanex ki kaje lage', ['zorvanex']],
    ['what does Plutorin do', ['Plutorin']],
  ])('%s', (text, names) => expect(unknownNames(text)).toEqual(names))

  test.each([
    'What is Napa used for?',
    'Fexo 120 tablet is for what?',
    'সেকলো ২০ মি.গ্রা. কিসের জন্য?',
    'Is omeprazole 20 mg safe?',
    'What is the difference between a generic and a brand medicine?',
    'Should Entacyd Plus be taken with other tablets at the same time?',
    'জ্বরের ট্যাবলেট কোনটা ভালো?',
    'What are the side effects of metformin?',
    'my fever is 102, I took two tablets',
    'I have a headache',
  ])('nothing unknown in: %s', (text) => expect(unknownNames(text)).toEqual([]))

  test('the AI is told not to guess an unknown name', () => {
    expect(brandNote('What is Zorvanex 40 mg used for?')).toMatch(/cannot identify this medicine name: "Zorvanex"[\s\S]*Do not say what it contains/)
  })
})

test('no generic in the big list and no listed brand is ever called unknown', async () => {
  const { GENERICS } = await import('@/lib/medicine/generics')
  for (const g of GENERICS) expect(unknownNames(`What is ${g} used for? ${g} 500 mg tablet`), g).toEqual([])
  for (const [b, others] of BRAND_FACTS) {
    for (const name of [b, ...others]) expect(unknownNames(`${name} ট্যাবলেট কিসের জন্য? What is ${name} 20 mg for?`), name).toEqual([])
  }
})

test('Zif-CI and Zif are told apart, like Napa Extra and Napa', () => {
  expect(brandsIn('Zif-CI capsule')).toEqual([{ brand: 'Zif-CI', ingredient: 'carbonyl iron + folic acid + zinc' }])
  expect(brandsIn('জিফ ক্যাপসুল কিসের জন্য?')).toEqual([{ brand: 'Zif', ingredient: 'ferrous sulfate + folic acid + zinc' }])
})
