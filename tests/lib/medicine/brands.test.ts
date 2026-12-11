import { BRAND_FACTS, brandNote, brandsIn } from '@/lib/medicine/brands'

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
