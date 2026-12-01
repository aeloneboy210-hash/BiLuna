import { startPageFor } from '@/lib/portals'

test('someone signed in goes from the welcome page to their own portal', () => {
  expect(startPageFor('patient')).toBe('/patient')
  expect(startPageFor('doctor')).toBe('/doctor')
  expect(startPageFor('org_admin')).toBe('/org')
})

test('a visitor who is not signed in stays on the welcome page', () => {
  expect(startPageFor(null)).toBe(null)
})
