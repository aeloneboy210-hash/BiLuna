import { parseProfileEdit, profileError } from '@/lib/doctor/profile'

const form = (fields: Record<string, string | string[]>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(fields)) for (const one of [v].flat()) f.append(k, one)
  return f
}

test('a profile edit is read and tidied', () => {
  expect(parseProfileEdit(form({ workplace: '  Sample  Clinic ', languages: ['bn', 'en'], bio: '  Kind words.  ' }))).toEqual({
    ok: true,
    value: { workplace: 'Sample Clinic', languages: ['en', 'bn'], bio: 'Kind words.' },
  })
})

test('an empty "about me" is saved as nothing', () => {
  const r = parseProfileEdit(form({ workplace: 'Clinic', languages: ['en'], bio: '   ' }))
  expect(r).toEqual({ ok: true, value: { workplace: 'Clinic', languages: ['en'], bio: null } })
})

test('each wrong field gives its own message key, matching the database limits', () => {
  const good = { workplace: 'Clinic', languages: ['en'], bio: '' }
  expect(parseProfileEdit(form({ ...good, workplace: 'a' }))).toEqual({ ok: false, error: 'badWorkplace' })
  expect(parseProfileEdit(form({ ...good, workplace: 'x'.repeat(121) }))).toEqual({ ok: false, error: 'badWorkplace' })
  expect(parseProfileEdit(form({ ...good, languages: [] }))).toEqual({ ok: false, error: 'badLanguages' })
  expect(parseProfileEdit(form({ ...good, languages: ['fr'] }))).toEqual({ ok: false, error: 'badLanguages' })
  expect(parseProfileEdit(form({ ...good, bio: 'x'.repeat(401) }))).toEqual({ ok: false, error: 'badBio' })
})

test('the database refusals become the same messages', () => {
  expect(profileError('bad_workplace')).toBe('badWorkplace')
  expect(profileError('bad_languages')).toBe('badLanguages')
  expect(profileError('bad_bio')).toBe('badBio')
  expect(profileError('something else')).toBe('failed')
})
