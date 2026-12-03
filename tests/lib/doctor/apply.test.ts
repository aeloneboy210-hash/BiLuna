import { SPECIALTIES, applicationError, cleanBmdc, parseApplication, wantsDoctor } from '@/lib/doctor/apply'
import { dictionaries } from '@/lib/i18n/dictionaries'

const form = (fields: Record<string, string | string[]>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(fields)) for (const one of [v].flat()) f.append(k, one)
  return f
}

test('BMDC numbers are tidied the same way the database tidies them', () => {
  expect(cleanBmdc(' a- 12345 ')).toBe('A-12345')
  expect(cleanBmdc('A12345')).toBe('A12345')
  expect(cleanBmdc('12345')).toBe('12345')
})

test.each(['', 'hello', 'A-', '12345678', 'ABCDE-1', 'A--1'])('BMDC number %j is refused', (v) => {
  expect(cleanBmdc(v)).toBeNull()
})

test('a full application is read', () => {
  const r = parseApplication(form({ specialty: 'medicine', bmdc: 'a-123', workplace: '  Test Clinic ', languages: ['en', 'bn'] }))
  expect(r).toEqual({ ok: true, value: { specialty: 'medicine', bmdc: 'A-123', workplace: 'Test Clinic', languages: ['en', 'bn'] } })
})

test('each missing or wrong field gives its own message key', () => {
  const good = { specialty: 'medicine', bmdc: 'A-1', workplace: 'Clinic', languages: ['en'] }
  expect(parseApplication(form({ ...good, specialty: 'wizard' }))).toEqual({ ok: false, error: 'badSpecialty' })
  expect(parseApplication(form({ ...good, bmdc: 'x' }))).toEqual({ ok: false, error: 'badBmdc' })
  expect(parseApplication(form({ ...good, workplace: 'a' }))).toEqual({ ok: false, error: 'badWorkplace' })
  expect(parseApplication(form({ ...good, workplace: 'x'.repeat(121) }))).toEqual({ ok: false, error: 'badWorkplace' })
  expect(parseApplication(form({ ...good, languages: [] }))).toEqual({ ok: false, error: 'badLanguages' })
  expect(parseApplication(form({ ...good, languages: ['fr'] }))).toEqual({ ok: false, error: 'badLanguages' })
})

test('every specialty matches the database rule and has a name in both languages', () => {
  for (const s of SPECIALTIES) {
    expect(s).toMatch(/^[a-z_]{2,30}$/)
    expect(dictionaries.en.joinDoctor.specialties[s]).toBeTruthy()
    expect(dictionaries.bn.joinDoctor.specialties[s]).toBeTruthy()
  }
})

test('database refusals become the right message', () => {
  expect(applicationError('bmdc_taken')).toBe('bmdcTaken')
  expect(applicationError('has_patient_data')).toBe('hasPatientData')
  expect(applicationError('already_applied')).toBe('alreadyApplied')
  expect(applicationError('demo_account')).toBe('demoAccount')
  expect(applicationError('bad_bmdc')).toBe('badBmdc')
  expect(applicationError('something else')).toBe('failed')
  expect(applicationError(undefined)).toBe('failed')
})

test('only the exact "doctor" choice starts the doctor path', () => {
  expect(wantsDoctor('doctor')).toBe(true)
  expect(wantsDoctor(['doctor'])).toBe(true)
  expect(wantsDoctor('Doctor')).toBe(false)
  expect(wantsDoctor(undefined)).toBe(false)
  expect(wantsDoctor(null)).toBe(false)
})
