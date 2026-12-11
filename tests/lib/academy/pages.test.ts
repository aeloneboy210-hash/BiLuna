import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))

/** The signed-in Academy page rendered to HTML with a stand-in database, in English and Bangla, on each part. */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'

let lang: 'en' | 'bn' = 'en'
let replies: Record<string, { data?: unknown; error?: { message: string } | null }> = {}
const client = { rpc: async (fn: string) => ({ data: replies[fn]?.data ?? null, error: replies[fn]?.error ?? null }) }
vi.mock('@/lib/health/chat-store', () => ({ db: async () => client, spendAiQuota: async () => 'ok' }))
vi.mock('@/lib/auth/require-portal', () => ({ requirePortal: async () => ({ role: 'patient', isDemo: false, consented: true }) }))
vi.mock('next/navigation', () => ({ redirect: () => {}, notFound: () => {}, useRouter: () => ({ refresh: () => {} }), usePathname: () => '/patient/academy' }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('@/lib/i18n/server', async () => {
  const { dictionaries } = await import('@/lib/i18n/dictionaries')
  return { getDict: async () => ({ dict: dictionaries[lang], lang }) }
})

import { dictionaries } from '@/lib/i18n/dictionaries'
import AcademyPage from '@/app/(portal)/patient/academy/page'
import { FEATURES, featureHref } from '@/lib/features'
import { MODULES, moduleHref } from '@/lib/modules'

const text = (s: string) => s.replace(/<!-- -->/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')
const html = async (tab?: string) =>
  text(renderToString((await AcademyPage({ searchParams: Promise.resolve({ tab }) })) as ReturnType<typeof createElement>))

beforeEach(() => {
  replies = {}
})

describe.each(['en', 'bn'] as const)('Academy page in %s', (l) => {
  const t = dictionaries[l].academy
  beforeEach(() => {
    lang = l
  })
  it('opens on the Curiosity Explorer with all four parts', async () => {
    const out = await html()
    expect(out).toContain(t.title)
    for (const k of ['explore', 'research', 'workspace', 'learn'] as const) expect(out).toContain(t.tabs[k])
    expect(out).toContain(t.explore.intro)
    expect(out).toContain('aria-selected="true" aria-controls="panel-explore"')
    expect(out).toContain(t.level.simple)
  })
  it('lists the person’s projects and discoveries', async () => {
    replies.academy_projects_list = { data: [{ id: 'p1', title: 'Dengue study', question: 'Why?', items: 4, updated_at: '2026-12-12' }] }
    replies.academy_items_list = { data: [{ id: 'd1', project_id: null, kind: 'discovery', section: '', title: 'Black holes', body: 'Saved text', by_ai: true, url: 'https://en.wikipedia.org/wiki/Black_hole', source_id: null, meta: null, created_at: 'a', updated_at: 'b' }] }
    const out = await html('workspace')
    expect(out).toContain('Dengue study')
    expect(out).toContain('Black holes')
    expect(out).toContain(t.workspace.byAi)
    expect(out).toContain(t.workspace.privacy)
    expect(out).toContain('aria-selected="true" aria-controls="panel-workspace"')
  })
  it('still opens when the database is unreachable', async () => {
    replies.academy_projects_list = { error: { message: 'boom' } }
    const out = await html('research')
    expect(out).toContain(t.research.intro)
    expect(out).toContain(t.workspace.empty)
  })
})

describe('Academy is open in the menu', () => {
  it('module and feature card link to the page', () => {
    expect(moduleHref(MODULES.find((m) => m.id === 'academy')!)).toBe('/patient/academy')
    expect(featureHref(FEATURES.find((f) => f.id === 'academy')!)).toBe('/patient/academy')
  })
})
