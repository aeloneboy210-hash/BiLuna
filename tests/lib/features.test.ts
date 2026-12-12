import { FEATURES, featureHref, featurePanel, parseFeature } from '@/lib/features'
import { MODULES } from '@/lib/modules'
import { dictionaries } from '@/lib/i18n/dictionaries'

test('every one of the eight modules has at least one feature card', () => {
  for (const m of MODULES)
    expect(
      FEATURES.some((f) => f.module === m.id),
      m.id,
    ).toBe(true)
})

test('the features ready today, in order', () => {
  expect(FEATURES.filter((f) => f.ready).map((f) => f.id)).toEqual([
    'ask',
    'body',
    'report',
    'prescription',
    'translate',
    'prep',
    'profile',
    'medicine',
    'navigator',
    'academy',
    'economics',
  ])
})

test('a ready feature opens in the portal, never the roadmap', () => {
  for (const f of FEATURES.filter((x) => x.ready)) expect(featureHref(f).startsWith('/patient'), f.id).toBe(true)
  expect(featureHref(FEATURES.find((f) => f.id === 'ask')!)).toBe('/patient')
  expect(featureHref(FEATURES.find((f) => f.id === 'body')!)).toBe('/patient?f=body')
  expect(featureHref(FEATURES.find((f) => f.id === 'profile')!)).toBe('/patient/intelligence')
})

test('a coming-soon feature leads to its module on the roadmap', () => {
  const wellness = FEATURES.find((f) => f.id === 'wellness')!
  expect(wellness.ready).toBe(false)
  expect(featureHref(wellness)).toBe('/roadmap#wellness')
  expect(featureHref(FEATURES.find((f) => f.id === 'economics')!)).toBe('/patient/economics')
  expect(featureHref(FEATURES.find((f) => f.id === 'navigator')!)).toBe('/patient/navigator')
  expect(featureHref(FEATURES.find((f) => f.id === 'medicine')!)).toBe('/patient/medicine')
})

test('which tool the chat opens for a feature', () => {
  expect(featurePanel('body')).toBe('picker')
  expect(featurePanel('report')).toBe('attach')
  expect(featurePanel('prescription')).toBe('attach')
  expect(featurePanel('translate')).toBe('attach')
  expect(featurePanel('prep')).toBe(null)
})

test.each([undefined, '', 'nope', 'medicine', 'profile', 'ask', ['body'], 'BODY', '<script>'])(
  'parseFeature(%p) is null (unknown, not ready, or not a chat tool)',
  (v) => expect(parseFeature(v)).toBe(null),
)
test.each(['body', 'report', 'prescription', 'translate', 'prep'] as const)('parseFeature keeps %s', (v) => expect(parseFeature(v)).toBe(v))

test('every feature has a name, tag and line in both languages', () => {
  for (const lang of ['en', 'bn'] as const) {
    for (const f of FEATURES) {
      const words = dictionaries[lang].features.cards[f.id]
      expect(words.title.trim(), `${lang} ${f.id}`).not.toBe('')
      expect(words.tag.trim(), `${lang} ${f.id}`).not.toBe('')
      expect(words.text.trim(), `${lang} ${f.id}`).not.toBe('')
    }
  }
})
