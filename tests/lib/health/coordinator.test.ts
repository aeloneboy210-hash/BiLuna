import { expect, test } from 'vitest'
import { planNotes, planTurn, translateTarget } from '@/lib/health/coordinator'
import { extractTrace, traceTag } from '@/lib/health/trace'

const patient = (body: string) => ({ author: 'patient' as const, body })

test('a plain health question: emergency check, language, guideline cards, answer, safety, conflicts, sources', () => {
  const plan = planTurn({ history: [patient('I have a fever since yesterday')], lang: 'en', profile: null, file: false })
  expect(plan.steps).toEqual(['emergency', 'language', 'knowledge', 'reply', 'safety', 'conflicts', 'sources'])
  expect(plan.cardIds).toContain('fever')
  expect(plan.danger).toBeNull()
})

test('profile, file, translation, the 3D body and simple words join the plan only when they apply', () => {
  const plan = planTurn({
    history: [patient('📎 report.jpg\nবাংলায় অনুবাদ করুন')],
    lang: 'bn',
    profile: '- Age: 30',
    file: true,
    simple: true,
  })
  expect(plan.steps).toEqual(['emergency', 'language', 'profile', 'file', 'translate', 'simple', 'reply', 'safety', 'conflicts'])
  expect(plan.translate).toBe('bn')
  const pointed = planTurn({ history: [patient('📍 Lower belly, right')], lang: 'en', profile: null, file: false })
  expect(pointed.steps).toContain('body')
})

test('danger words are found first, apart from the AI', () => {
  expect(planTurn({ history: [patient('chest pain and sweating')], lang: 'en', profile: null, file: false }).danger).toBe('heart')
})

test('which language a document should be translated into', () => {
  expect(translateTarget('Translate into Bangla')).toBe('bn')
  expect(translateTarget('ইংরেজিতে অনুবাদ করুন')).toBe('en')
  expect(translateTarget('অনুবাদ করে দিন')).toBe('bn')
  expect(translateTarget('translate this')).toBe('en')
  expect(translateTarget('I have a headache')).toBeNull()
})

test('a translate request without a file explains that files are not kept', () => {
  const plan = planTurn({ history: [patient('translate my report into Bangla')], lang: 'bn', profile: null, file: false })
  expect(planNotes(plan, 'bn')).toContain('does not keep files')
})

test('the trace goes on as a tag and comes back intact', () => {
  const trace = [{ id: 'emergency' as const, detail: 'clear' }, { id: 'sources' as const, detail: '2/2' }, { id: 'reply' as const }]
  const out = extractTrace(`Answer\n${traceTag(trace)}`)
  expect(out).toEqual({ text: 'Answer', trace })
  expect(extractTrace('[[trace: hacked:x, safety:passed]]').trace).toEqual([{ id: 'safety', detail: 'passed' }])
})

import { showsHow } from '@/lib/health/trace'
test('"How BiLuna answered" shows only under explanations of a sickness, medicine, report or prescription', () => {
  const trace = [{ id: 'emergency' as const, detail: 'clear' }, { id: 'reply' as const }]
  expect(showsHow(trace, true)).toBe(true)
  expect(showsHow(trace, false)).toBe(false)
  expect(showsHow([...trace, { id: 'file' as const }], false)).toBe(true)
  expect(showsHow([], true)).toBe(false)
})
