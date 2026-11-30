import { expect, test } from 'vitest'
import { speakable, speechPieces } from '@/lib/health/speech-text'

test('reads the words, not the marks', () => {
  expect(
    speakable('**What to do now:**\n• Rest the arm\n• Use a warm compress 🔥\n\nHow sure I am: fairly sure.\n[[options: Yes | No]]'),
  ).toBe('What to do now: Rest the arm. Use a warm compress. How sure I am: fairly sure.')
})

test('keeps Bangla sentence ends', () => {
  expect(speakable('জ্বর হলে বিশ্রাম নিন।\n- পানি পান করুন')).toBe('জ্বর হলে বিশ্রাম নিন। পানি পান করুন.')
})

test('cuts long text into short pieces at sentence ends', () => {
  const text = Array.from({ length: 12 }, (_, i) => `This is sentence number ${i + 1} about resting.`).join(' ')
  const pieces = speechPieces(text)
  expect(pieces.length).toBeGreaterThan(1)
  expect(pieces.every((p) => p.length <= 270)).toBe(true)
  expect(pieces.join(' ')).toBe(text)
})

test('a very long sentence is cut too', () => {
  const pieces = speechPieces(`${'word, '.repeat(120)}end.`)
  expect(pieces.every((p) => p.length <= 270)).toBe(true)
})

test('says its name the right way: Bee Luna in English, বিলুনা in Bangla', () => {
  expect(speakable('My name is BiLuna.', 'en')).toBe('My name is Bee Luna.')
  expect(speakable('আমি BiLuna।', 'bn')).toBe('আমি বিলুনা।')
  expect(speakable('আমি বিলুনা।', 'bn')).toBe('আমি বিলুনা।')
})
