import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { NOT_SHOWN } from '@/lib/body/anatomy'

test('the hidden outer genital parts are real ids in the model, and the bladder and prostate stay', () => {
  const ids = new Set((JSON.parse(readFileSync('public/models/anatomy/parts-v1.json', 'utf8')) as { id: string }[]).map((p) => p.id))
  for (const id of NOT_SHOWN) expect(ids.has(id), id).toBe(true)
  expect(NOT_SHOWN.has('urinary-bladder')).toBe(false)
  expect(NOT_SHOWN.has('prostate')).toBe(false)
})

import { BODY_PARTS, regionAt } from '@/lib/body/regions'
test('the private parts can still be chosen: a tap between the legs at the front, and an area button name', () => {
  expect(regionAt({ y: 0.46, x: 0.05, front: true })).toBe('groin')
  expect(regionAt({ y: 0.46, x: 0.4, front: true })).toBe('leftLeg')
  expect(regionAt({ y: 0.5, x: 0, front: true })).toBe('lowerAbdomen')
  expect(BODY_PARTS.groin).toEqual({ en: 'Private parts', bn: 'গোপনাঙ্গ' })
})
