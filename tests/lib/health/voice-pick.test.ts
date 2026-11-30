import { expect, test } from 'vitest'
import { pickVoice, voicesFor } from '@/components/health/useSpeech'

const v = (name: string, lang: string) => ({ name, lang, voiceURI: name }) as SpeechSynthesisVoice
const LIST = [
  v('Microsoft David - English (United States)', 'en-US'),
  v('Google UK English Female', 'en-GB'),
  v('Microsoft Aria Online (Natural) - English (United States)', 'en-US'),
  v('Microsoft Nabanita Online (Natural) - Bangla (Bangladesh)', 'bn-BD'),
  v('Google বাংলা', 'bn-IN'),
  v('Microsoft Hazel - English (United Kingdom)', 'en-GB'),
]

test('natural voices first, Google next, the old robotic desktop voices last', () => {
  expect(voicesFor(LIST, 'en').map((x) => x.name)).toEqual([
    'Microsoft Aria Online (Natural) - English (United States)',
    'Google UK English Female',
    'Microsoft David - English (United States)',
    'Microsoft Hazel - English (United Kingdom)',
  ])
  expect(pickVoice(LIST, 'bn')?.name).toBe('Microsoft Nabanita Online (Natural) - Bangla (Bangladesh)')
})

test('the voice the patient chose wins, if the device still has it', () => {
  expect(pickVoice(LIST, 'en', 'Google UK English Female')?.name).toBe('Google UK English Female')
  expect(pickVoice(LIST, 'en', 'Gone voice')?.name).toContain('Aria')
})

test('no Bangla voice means none, never an English one', () => {
  expect(pickVoice(LIST.filter((x) => !x.lang.startsWith('bn')), 'bn')).toBeNull()
})

test("the owner's picks come first for English: Google US English, then Microsoft Mark", () => {
  const withPicks = [
    ...LIST,
    v('Microsoft Mark - English (United States)', 'en-US'),
    v('Google US English', 'en-US'),
  ]
  expect(voicesFor(withPicks, 'en').slice(0, 2).map((x) => x.name)).toEqual([
    'Google US English',
    'Microsoft Mark - English (United States)',
  ])
  // Edge on Windows has no Google voice: Mark is the default there.
  expect(pickVoice(withPicks.filter((x) => !/^Google/.test(x.name)), 'en')?.name).toContain('Mark')
  // A voice the patient chose themselves still wins.
  expect(pickVoice(withPicks, 'en', 'Google UK English Female')?.name).toBe('Google UK English Female')
})
