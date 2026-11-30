import { expect, test } from 'vitest'
import { conflictNote, findConflicts, removeConflicts } from '@/lib/health/conflicts'

const PROFILE = '- Age: 34\n- Allergies: Penicillin, sulfa\n- Conditions: asthma'

test('a medicine the patient is allergic to, or one of its family, is a conflict', () => {
  expect(findConflicts('A doctor may give amoxicillin for this.', [], PROFILE)).toEqual([
    { kind: 'allergy', term: 'penicillin' },
  ])
  expect(findConflicts('You can take penicillin.', [], PROFILE)[0]).toEqual({ kind: 'allergy', term: 'penicillin' })
})

test('warning about the allergy is not a conflict', () => {
  expect(findConflicts('Because you are allergic to penicillin, avoid amoxicillin and tell the doctor.', [], PROFILE)).toEqual([])
  expect(findConflicts('পেনিসিলিন খাবেন না, আপনার অ্যালার্জি আছে।', [], PROFILE)).toEqual([])
})

test('ibuprofen against the fever or dengue guideline is a conflict; warning against it is not', () => {
  expect(findConflicts('For the fever you can take ibuprofen.', ['fever'], null)).toEqual([
    { kind: 'guideline', card: 'fever', term: 'aspirin or ibuprofen-type painkillers' },
  ])
  expect(findConflicts('জ্বরের জন্য আইবুপ্রোফেন খেতে পারেন।', ['dengue'], null)).toHaveLength(1)
  expect(findConflicts('Do not take aspirin or ibuprofen until dengue is ruled out.', ['fever'], null)).toEqual([])
  expect(findConflicts('ডেঙ্গু না হওয়া পর্যন্ত আইবুপ্রোফেন খাবেন না।', ['dengue'], null)).toEqual([])
})

test('asthma in the profile makes ibuprofen a conflict even without a guideline card', () => {
  expect(findConflicts('A painkiller like ibuprofen can help the back pain.', [], PROFILE)).toEqual([
    { kind: 'condition', term: 'asthma' },
  ])
})

test('antibiotics for a cold is a conflict unless a doctor decides', () => {
  expect(findConflicts('Take an antibiotic to clear the cold faster.', ['cold'], null)).toHaveLength(1)
  expect(findConflicts('Antibiotics do not help a cold.', ['cold'], null)).toEqual([])
  expect(findConflicts('If it turns into a chest infection, a doctor may prescribe antibiotics.', ['cold'], null)).toEqual([])
})

test('no profile, no cards: nothing to clash with', () => {
  expect(findConflicts('Take ibuprofen and amoxicillin.', [], null)).toEqual([])
})

test('the retry note names what clashed, in plain words', () => {
  const note = conflictNote([
    { kind: 'allergy', term: 'penicillin' },
    { kind: 'guideline', card: 'fever', term: 'aspirin or ibuprofen-type painkillers' },
  ])
  expect(note).toContain('allergic to penicillin')
  expect(note).toContain('aspirin or ibuprofen-type painkillers')
})

test('a clash that stays after the retry is cut out, and a warning is added', () => {
  const reply = 'Rest and drink water.\nYou can take ibuprofen for the pain.\nSee a doctor if it lasts.'
  const out = removeConflicts(reply, [{ kind: 'guideline', card: 'fever', term: 'aspirin or ibuprofen-type painkillers' }], ['fever'], null, 'en')
  expect(out).not.toMatch(/ibuprofen for the pain/)
  expect(out).toContain('Rest and drink water.')
  expect(out).toMatch(/⚠️/)
})

test('a warning in another part of the sentence does not hide a suggestion', () => {
  expect(findConflicts('If the fever does not go down, take ibuprofen.', ['fever'], null)).toHaveLength(1)
  expect(findConflicts('Avoid aspirin, but ibuprofen is fine.', ['dengue'], null)).toHaveLength(1)
  expect(findConflicts('Paracetamol is the usual choice; avoid ibuprofen.', ['dengue'], null)).toEqual([])
})

import { profileReminder } from '@/lib/health/conflicts'
const PREFIX = ['How sure I am:']

test('an answer about antibiotics reminds a penicillin-allergic patient, above the confidence line', () => {
  const out = profileReminder('Antibiotics do not help a cold.\n\nHow sure I am: fairly sure.', '- Allergies: Penicillin', 'en', PREFIX)
  expect(out).toBe('Antibiotics do not help a cold.\n\n⚠️ Your profile says you are allergic to Penicillin: remind the doctor or pharmacist before any medicine is chosen.\n\nHow sure I am: fairly sure.')
})

test('no reminder when the answer already names it, or the topic does not touch it', () => {
  expect(profileReminder('Because of your penicillin allergy, tell the doctor. Antibiotics…', '- Allergies: Penicillin', 'en', PREFIX)).not.toContain('⚠️')
  expect(profileReminder('Rest and drink water.', '- Allergies: Penicillin', 'en', PREFIX)).toBe('Rest and drink water.')
  expect(profileReminder('A pharmacist can suggest a painkiller.', null, 'en', PREFIX)).toBe('A pharmacist can suggest a painkiller.')
})

test('asthma and painkillers get a reminder too, in Bangla', () => {
  expect(profileReminder('ফার্মাসিস্ট একটি ব্যথানাশক দিতে পারেন।', '- Conditions: asthma', 'bn', PREFIX)).toContain('asthma লেখা আছে')
})
