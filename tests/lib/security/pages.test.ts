import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))

/** The privacy and security pages rendered to HTML in English and Bangla with a stand-in database. */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'

let lang: 'en' | 'bn' = 'en'
let replies: Record<string, { data?: unknown; error?: { message: string } | null }> = {}
const client = { rpc: async (fn: string) => ({ data: replies[fn]?.data ?? null, error: replies[fn]?.error ?? null }) }
vi.mock('@/lib/health/chat-store', () => ({ db: async () => client }))
vi.mock('@/lib/auth/require-portal', () => ({
  requireSignedIn: async () => ({ role: 'patient', displayName: 'Amina', isDemo: false, consented: true, lang: null, twoStep: false, needsTwoStep: false }),
}))
vi.mock('next/navigation', () => ({ redirect: () => {}, notFound: () => {}, useRouter: () => ({ refresh: () => {}, replace: () => {} }) }))
vi.mock('@/lib/i18n/server', async () => {
  const { dictionaries } = await import('@/lib/i18n/dictionaries')
  return { getDict: async () => ({ dict: dictionaries[lang], lang }) }
})

import { dictionaries } from '@/lib/i18n/dictionaries'
import PrivacyPage from '@/app/(site)/account/privacy/page'
import SecurityPage from '@/app/(site)/security/page'

const text = (s: string) => s.replace(/<!-- -->/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')
const html = async (page: () => Promise<unknown>) => text(renderToString((await page()) as ReturnType<typeof createElement>))

beforeEach(() => {
  replies = {}
})

describe.each(['en', 'bn'] as const)('in %s', (l) => {
  const t = dictionaries[l].security
  beforeEach(() => {
    lang = l
  })
  it('the public page lists what is done, what is not, and how long things are kept', async () => {
    const out = await html(SecurityPage)
    expect(out).toContain(t.page.title)
    expect(out).toContain(t.beta)
    expect(out).toContain(t.page.later[1])
    expect(out).toContain(t.page.retention[1])
  })
  it('the privacy page shows what is kept, who reached it, sign-ins and two-step sign-in', async () => {
    replies.my_data_summary = { data: [{ kind: 'medicines', n: 2 }, { kind: 'chats', n: 0 }] }
    replies.my_access_history = { data: [{ at: '2026-12-12T03:00:00Z', action: 'doctor_opened', actor_role: 'doctor', actor_name: 'Dr. Karim', by_me: false }] }
    replies.my_sessions = { data: [{ id: 'a', signed_in_at: '2026-12-12T01:00:00Z', last_active: '2026-12-12T03:00:00Z', device: 'Chrome/131 Android', network: '103.120.x.x', two_step: false, current: true }] }
    replies.my_biluna_id = { data: 'BL-0A1B2C3D4E' }
    replies.my_record_reports = { data: [{ id: 'r1', about: 'doctor_note', details: 'The note says I smoke.', status: 'fixed', owner_note: 'Corrected.', created_at: '2026-12-12T03:00:00Z', decided_at: null }] }
    const out = await html(PrivacyPage)
    expect(out).toContain('BL-0A1B2C3D4E')
    expect(out).toContain(t.report.title)
    expect(out).toContain('The note says I smoke.')
    expect(out).toContain(t.report.status.fixed)
    expect(out).toContain('Corrected.')
    expect(out).toContain(t.keeps.kinds.medicines)
    expect(out).not.toContain(`<dt class="text-body">${t.keeps.kinds.chats}</dt>`)
    expect(out).toContain('Dr. Karim')
    expect(out).toContain(t.history.actions.doctor_opened)
    expect(out).toContain('103.120.x.x')
    expect(out).toContain(t.twoStep.start)
    expect(out).toContain('/account/download')
  })
  it('a person nobody else has reached is told so', async () => {
    const out = await html(PrivacyPage)
    expect(out).toContain(t.history.none)
    expect(out).toContain(t.keeps.none)
  })
})
