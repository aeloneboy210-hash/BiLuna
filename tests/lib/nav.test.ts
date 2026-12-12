import { navFor } from '@/lib/ui/nav'
import { profileCompleteness } from '@/lib/demo/sample'

test('the patient menu starts with the chat, then features, the dashboard and the other seven modules', () => {
  const items = navFor('patient')
  expect(items.slice(0, 3)).toMatchObject([
    { key: 'chat', href: '/patient' },
    { key: 'features', href: '/patient/features' },
    { key: 'dashboard', href: '/patient/dashboard' },
  ])
  expect(items.slice(3).map((i) => i.key)).toEqual(['intelligence', 'medicine', 'navigator', 'wellness', 'academy', 'careers', 'economics'])
})

test('planned modules in the sidebar lead to the roadmap', () => {
  const wellness = navFor('patient').find((i) => i.key === 'wellness')
  expect(wellness?.href).toBe('/roadmap#wellness')
  expect(navFor('patient').find((i) => i.key === 'economics')?.href).toBe('/patient/economics')
  expect(navFor('patient').find((i) => i.key === 'navigator')?.href).toBe('/patient/navigator')
  expect(navFor('patient').find((i) => i.key === 'medicine')?.href).toBe('/patient/medicine')
})

test('no two patient menu items go to the same page', () => {
  const hrefs = navFor('patient').map((i) => i.href)
  expect(new Set(hrefs).size).toBe(hrefs.length)
})

test.each([
  ['doctor', '/doctor'],
  ['org_admin', '/org'],
] as const)('the %s sidebar starts at its own portal and shows no patient modules', (role, home) => {
  const items = navFor(role)
  expect(items[0]).toMatchObject({ href: home })
  expect(items.some((i) => i.key === 'health')).toBe(false)
})

test("no sidebar links into another role's portal", () => {
  for (const [role, others] of [
    ['patient', ['/doctor', '/org']],
    ['doctor', ['/org']],
    ['org_admin', ['/patient', '/doctor']],
  ] as const) {
    for (const item of navFor(role)) {
      for (const other of others) expect(item.href.startsWith(other), `${role} → ${item.href}`).toBe(false)
    }
  }
})

test('the doctor menu: their portal, their own health (the patient chat), then the roadmap', () => {
  expect(navFor('doctor')).toEqual([
    { key: 'doctorPortal', href: '/doctor', icon: 'home' },
    { key: 'myHealth', href: '/patient', icon: 'chat' },
    { key: 'roadmap', href: '/roadmap', icon: 'map' },
  ])
})

test('profile completeness counts filled fields', () => {
  expect(profileCompleteness({ a: 'x', b: 'y', c: null, d: 'z' })).toEqual({ filled: 3, total: 4, percent: 75 })
  expect(profileCompleteness({})).toEqual({ filled: 0, total: 0, percent: 0 })
  expect(profileCompleteness({ a: '', b: '  ' })).toEqual({ filled: 0, total: 2, percent: 0 })
})
