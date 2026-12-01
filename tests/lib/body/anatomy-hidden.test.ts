import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { NOT_SHOWN } from '@/lib/body/anatomy'

test('the hidden outer genital parts are real ids in the model, and the bladder and prostate stay', () => {
  const ids = new Set((JSON.parse(readFileSync('public/models/anatomy/parts-v1.json', 'utf8')) as { id: string }[]).map((p) => p.id))
  for (const id of NOT_SHOWN) expect(ids.has(id), id).toBe(true)
  expect(NOT_SHOWN.has('urinary-bladder')).toBe(false)
  expect(NOT_SHOWN.has('prostate')).toBe(false)
})
