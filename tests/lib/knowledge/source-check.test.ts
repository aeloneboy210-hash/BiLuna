import { expect, test } from 'vitest'
import { checkSources, conceptsOf } from '@/lib/knowledge/source-check'
import { checkedTag, extractChecked, extractSources, sourcesTag } from '@/lib/knowledge/catalog'

test('each card is broken into its advice ideas', () => {
  expect(conceptsOf('dengue')).toEqual(expect.arrayContaining(['mosquito', 'paracetamol', 'rest', 'fluids']))
  expect(conceptsOf('diarrhoea')).toEqual(expect.arrayContaining(['ors', 'zinc', 'breastfeed']))
})

test('an English answer that follows the dengue card is checked ✔', () => {
  const answer = 'Rest and drink plenty of water or ORS. Paracetamol is the usual choice for the fever; avoid ibuprofen.'
  expect(checkSources(answer, ['dengue', 'fever'])).toEqual(['dengue', 'fever'])
})

test('a Bangla answer is checked too', () => {
  const answer = 'বিশ্রাম নিন, প্রচুর পানি ও স্যালাইন খান। মশারি ব্যবহার করুন।'
  expect(checkSources(answer, ['dengue'])).toEqual(['dengue'])
})

test('"see a doctor" alone is not enough to count as following a card', () => {
  expect(checkSources('Please see a doctor soon, or go to a hospital.', ['dengue'])).toEqual([])
})

test('a card the answer did not use is not marked', () => {
  const answer = 'Rest and drink plenty of water. Paracetamol may help.'
  expect(checkSources(answer, ['fever', 'skin'])).toEqual(['fever'])
})

test('every card has enough ideas to be checked', () => {
  for (const id of ['fever', 'dengue', 'diarrhoea', 'cold', 'pneumonia', 'gastric', 'headache', 'bloodPressure', 'diabetes', 'pregnancy', 'childDanger', 'typhoid', 'jaundice', 'skin', 'asthma', 'anaemia', 'uti', 'allergy', 'backPain', 'stress'] as const) {
    expect(conceptsOf(id).length, id).toBeGreaterThanOrEqual(4)
  }
})

test('the checked tag goes on and comes off cleanly, next to the sources tag', () => {
  const body = `Answer\n${sourcesTag(['fever'])}\n${checkedTag(['fever'])}`
  const a = extractChecked(body)
  expect(a.ids).toEqual(['fever'])
  expect(extractSources(a.text)).toEqual({ text: 'Answer', ids: ['fever'] })
  expect(extractChecked('[[checked: nonsense, fever]]').ids).toEqual(['fever'])
})

test('a headache answer that only says rest and water is not marked as following the fever card', () => {
  const answer = 'Rest in a quiet dark room, drink water, and take breaks from screens.'
  expect(checkSources(answer, ['headache', 'fever'])).toEqual(['headache'])
})
