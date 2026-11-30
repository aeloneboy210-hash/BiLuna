import { expect, test } from 'vitest'
import { a11yClasses, parseA11y, toggleKey } from '@/lib/a11y/prefs'

test('the cookie is read safely: unknown words are dropped, order is fixed', () => {
  expect(parseA11y('simple,large,<script>,calm')).toEqual(['large', 'calm', 'simple'])
  expect(parseA11y(undefined)).toEqual([])
})

test('a mode turns on and off', () => {
  expect(toggleKey([], 'contrast')).toEqual(['contrast'])
  expect(toggleKey(['large', 'contrast'], 'large')).toEqual(['contrast'])
  expect(toggleKey(['simple'], 'large')).toEqual(['large', 'simple'])
})

test('each mode becomes a class on the page', () => {
  expect(a11yClasses(['large', 'calm'])).toBe('a11y-large a11y-calm')
})

import { localDigits } from '@/lib/i18n/lang'
test('numbers use Bangla digits in Bangla', () => {
  expect(localDigits('2 of 3', 'bn')).toBe('২ of ৩')
  expect(localDigits('2 of 3', 'en')).toBe('2 of 3')
})
