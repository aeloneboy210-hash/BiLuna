import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))

/** Academy's server side against a stand-in database (the real function and argument names, from 0033) and stand-in web services. */
const SIGNATURES: Record<string, string[]> = {
  academy_projects_list: [],
  academy_save_project: ['p_id', 'p_title', 'p_question'],
  academy_delete_project: ['p_id'],
  academy_items_list: ['p_project'],
  academy_save_item: ['p_id', 'p_project', 'p_kind', 'p_section', 'p_title', 'p_body', 'p_by_ai', 'p_url', 'p_source_id', 'p_meta'],
  academy_delete_item: ['p_id'],
}
type Reply = { data?: unknown; error?: { message: string } | null }
const calls: { fn: string; args: Record<string, unknown> }[] = []
let replies: Record<string, Reply> = {}
const client = {
  rpc: async (fn: string, args: Record<string, unknown> = {}) => {
    const expected = SIGNATURES[fn]
    if (!expected) throw new Error(`no such database function: ${fn}`)
    expect(Object.keys(args).sort()).toEqual([...expected].sort())
    calls.push({ fn, args })
    const r = replies[fn] ?? { data: null, error: null }
    return { data: r.data ?? null, error: r.error ?? null }
  },
}
let quota: 'ok' | 'limit' | 'error' = 'ok'
let spent = 0
vi.mock('@/lib/health/chat-store', () => ({
  db: async () => client,
  spendAiQuota: async () => {
    spent++
    return quota
  },
}))
vi.mock('@/lib/auth/require-portal', () => ({ requirePortal: async () => ({ role: 'patient', isDemo: false, consented: true }) }))
const asked: { system: string; user: string }[] = []
let aiReply: { ok: true; text: string } | { ok: false; error: 'busy' | 'error' } = { ok: true, text: '{}' }
let aiQueue: string[] = []
vi.mock('@/lib/academy/ai', () => ({
  askAi: async (system: string, user: string) => {
    asked.push({ system, user })
    const next = aiQueue.shift()
    return next ? { ok: true, text: next } : aiReply
  },
}))

const work = (id: string, abstract = true) => ({
  id: `https://openalex.org/${id}`,
  display_name: `Paper ${id}`,
  authorships: [{ author: { display_name: 'Ana Rahman' } }],
  publication_year: 2022,
  doi: `https://doi.org/10.1000/${id}`,
  abstract_inverted_index: abstract ? { Real: [0], 'abstract.': [1] } : null,
  cited_by_count: 3,
})
const fetched: string[] = []
let openalexDown = false
vi.stubGlobal('fetch', async (url: string) => {
  fetched.push(url)
  const u = new URL(url)
  if (u.hostname === 'api.openalex.org') {
    if (openalexDown) return new Response('down', { status: 503 })
    if (u.pathname.startsWith('/works/')) {
      const id = u.pathname.split('/')[2]
      return Response.json(work(id, id !== 'W9'))
    }
    return Response.json({ results: [work('W1'), work('W2'), work('W3')] })
  }
  if (u.hostname.endsWith('wikipedia.org')) {
    const lang = u.hostname.slice(0, 2)
    return Response.json({ query: { pages: [{ index: 1, title: lang === 'bn' ? 'আকাশ' : 'Sky', extract: 'An encyclopedia extract that is long enough to keep.', fullurl: `https://${lang}.wikipedia.org/wiki/Sky` }] } })
  }
  return new Response('nope', { status: 404 })
})

const A = await import('@/lib/academy/actions')

beforeEach(() => {
  calls.length = 0
  asked.length = 0
  fetched.length = 0
  replies = {}
  quota = 'ok'
  spent = 0
  openalexDown = false
  aiReply = { ok: true, text: '{}' }
  aiQueue = []
})

const CHAT = JSON.stringify({ level: 'simple', levelWhy: 'everyday words', best: { text: 'Light scatters. See https://made.up/link', why: 'w', kind: 'established', sources: [1] }, others: [], parts: [{ text: 'Paper says so.', kind: 'theory', sources: [2] }], related: ['Light'], next: [] })

describe('AI requests', () => {
  it('answers with encyclopedia pages and research papers it fetched, showing only those used', async () => {
    aiReply = { ok: true, text: CHAT }
    const r = await A.chatAction('Why is the sky blue?', 'auto', [], 'en')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(asked[0].user).toContain('[1] (Encyclopedia) Sky')
    expect(asked[0].user).toContain('(Research paper, 2022) Paper W1. Abstract: Real abstract.')
    expect(r.sources.map((s) => s.url)).toEqual(['https://en.wikipedia.org/wiki/Sky', 'https://doi.org/10.1000/W1'])
    expect(r.answer.best.text).toBe('Light scatters. See')
    expect(r.answer.level).toBe('simple')
    expect(r.chosen).toBe(false)
    expect(spent).toBe(1)
  })
  it('a level the learner chose wins, and earlier turns go along (at most 3)', async () => {
    aiReply = { ok: true, text: CHAT }
    const history = [1, 2, 3, 4].map((n) => ({ q: `Question ${n}`, a: `Answer ${n}` }))
    const r = await A.chatAction('and why?', 'advanced', history, 'en')
    expect(r.ok && r.answer.level).toBe('advanced')
    expect(r.ok && r.chosen).toBe(true)
    expect(asked[0].user).not.toContain('Question 1')
    expect(asked[0].user).toContain('Q: Question 4')
    expect(fetched.some((f) => f.includes('Question+4'))).toBe(true)
  })
  it('answers Bangla (and Banglish) in Bangla from Bangla Wikipedia', async () => {
    aiReply = { ok: true, text: CHAT }
    const r = await A.chatAction('আকাশ নীল কেন?', 'auto', [], 'en')
    expect(r.ok && r.lang).toBe('bn')
    expect(fetched.some((f) => f.includes('bn.wikipedia.org'))).toBe(true)
    expect(asked[0].system).toMatch(/Bangla/)
    expect(fetched.some((f) => f.includes('api.openalex.org'))).toBe(false)
  })
  it('a Bangla question is named in English and Bangla first, so English sources and papers are found too', async () => {
    aiQueue = ['{"en": "sky colour scattering", "bn": "আকাশের রং"}', CHAT]
    const r = await A.chatAction('আকাশ নীল কেন দেখায়?', 'auto', [], 'en')
    expect(r.ok).toBe(true)
    expect(asked).toHaveLength(2)
    expect(asked[0].system).toMatch(/search words/)
    expect(fetched.some((f) => f.includes('en.wikipedia.org') && f.includes('sky+colour+scattering'))).toBe(true)
    expect(fetched.some((f) => f.includes('api.openalex.org') && f.includes('sky+colour+scattering'))).toBe(true)
    expect(asked[1].user).toContain('(Encyclopedia) আকাশ')
    expect(asked[1].user).toContain('(Encyclopedia) Sky')
    expect(spent).toBe(1)
  })
  it('a danger message shows the emergency card, with no AI and nothing spent', async () => {
    const r = await A.chatAction('I want to kill myself', 'auto', [], 'en')
    expect(r).toMatchObject({ ok: false, error: 'danger' })
    expect(asked).toHaveLength(0)
    expect(spent).toBe(0)
  })
  it('refuses to write an assignment, without spending', async () => {
    const r = await A.lessonAction('write my assignment on photosynthesis', 'medium', 'en')
    expect(r).toEqual({ ok: false, error: 'ghost' })
    expect(spent).toBe(0)
  })
  it('stops at the daily limit before asking the AI', async () => {
    quota = 'limit'
    expect(await A.chatAction('volcanoes', 'auto', [], 'en')).toEqual({ ok: false, error: 'limit' })
    expect(asked).toHaveLength(0)
  })
  it('reports busy and broken answers plainly', async () => {
    aiReply = { ok: false, error: 'busy' }
    expect(await A.lessonAction('osmosis', 'medium', 'en')).toEqual({ ok: false, error: 'busy' })
    aiReply = { ok: true, text: 'not json' }
    expect(await A.lessonAction('osmosis', 'medium', 'en')).toEqual({ ok: false, error: 'error' })
    expect(await A.chatAction('x', 'auto', [], 'en')).toEqual({ ok: false, error: 'invalid' })
  })
})

describe('papers', () => {
  it('searching asks no AI and spends nothing', async () => {
    const r = await A.searchPapersAction('dengue', 'cited', '2020')
    expect(r.ok && r.papers.map((p) => p.id)).toEqual(['W1', 'W2', 'W3'])
    expect(fetched[0]).toContain('sort=cited_by_count%3Adesc')
    expect(spent).toBe(0)
    openalexDown = true
    expect(await A.searchPapersAction('dengue', 'x', null)).toEqual({ ok: false, error: 'error' })
  })
  it('explains a paper from the abstract fetched here, not from the browser', async () => {
    aiReply = { ok: true, text: '{"summary": "About something."}' }
    const r = await A.explainPaperAction('W5', 'medium', 'en')
    expect(r.ok).toBe(true)
    expect(fetched[0]).toContain('/works/W5')
    expect(asked[0].user).toContain('Real abstract.')
  })
  it('a paper without an abstract is not explained and spends nothing', async () => {
    expect(await A.explainPaperAction('W9', 'medium', 'en')).toEqual({ ok: false, error: 'noAbstract' })
    expect(spent).toBe(0)
    expect(await A.explainPaperAction('W1; drop table', 'medium', 'en')).toEqual({ ok: false, error: 'invalid' })
  })
  it('research questions rest on the same search, run again here', async () => {
    aiReply = { ok: true, text: JSON.stringify({ questions: [{ text: 'Q', why: 'w', papers: [2, 8] }], gaps: [] }) }
    const r = await A.ideasAction('dengue', 'relevance', null, 'en')
    expect(r.ok && r.papers).toHaveLength(3)
    expect(r.ok && r.ideas.questions[0].papers).toEqual([2])
    expect(asked[0].user).toContain('[3] Paper W3')
  })
})

describe('research workspace', () => {
  const P = '00000000-0000-4000-8000-000000000001'
  it('saves a paper with the details fetched from the index', async () => {
    replies.academy_save_item = { data: 'x' }
    replies.academy_items_list = { data: [] }
    const r = await A.savePaperAction(P, 'W2', 'Sources', '')
    expect(r.ok).toBe(true)
    const save = calls.find((c) => c.fn === 'academy_save_item')!
    expect(save.args).toMatchObject({ p_project: P, p_kind: 'paper', p_source_id: 'W2', p_url: 'https://doi.org/10.1000/W2', p_by_ai: false })
    expect((save.args.p_meta as Record<string, unknown>).abstract).toBeUndefined()
    expect((save.args.p_meta as Record<string, unknown>).title).toBe('Paper W2')
  })
  it('passes database refusals on as plain errors', async () => {
    replies.academy_save_item = { error: { message: 'exists' } }
    expect(await A.savePaperAction(P, 'W2', '', '')).toEqual({ ok: false, error: 'exists' })
    replies.academy_save_project = { error: { message: 'limit' } }
    expect(await A.saveProjectAction(null, 'New', '')).toEqual({ ok: false, error: 'limit' })
  })
  it('notes: no unsafe links, no project ids that are not ids', async () => {
    const base = { id: null, projectId: P, kind: 'link' as const, section: '', title: 'x', body: '', byAi: false }
    expect(await A.saveNoteAction({ ...base, url: 'javascript:alert(1)' })).toEqual({ ok: false, error: 'badUrl' })
    expect(await A.saveNoteAction({ ...base, projectId: 'nope', url: 'https://a.org' })).toEqual({ ok: false, error: 'notFound' })
    expect(calls).toHaveLength(0)
    replies.academy_save_item = { data: 'x' }
    replies.academy_items_list = { data: [] }
    await A.saveNoteAction({ ...base, kind: 'note', url: '', title: 'AI idea', byAi: true })
    expect(calls[0].args).toMatchObject({ p_kind: 'note', p_by_ai: true, p_url: null, p_meta: null })
  })
  it('discoveries keep only an encyclopedia link and are marked as AI', async () => {
    expect(await A.saveDiscoveryAction('Sky', 'text', 'https://evil.example/x')).toEqual({ ok: false, error: 'badUrl' })
    replies.academy_save_item = { data: 'x' }
    replies.academy_items_list = { data: [] }
    await A.saveDiscoveryAction('Sky', 'text', 'https://en.wikipedia.org/wiki/Sky')
    expect(calls[0].args).toMatchObject({ p_project: null, p_kind: 'discovery', p_by_ai: true })
  })
  it('reads items back, including a saved paper', async () => {
    replies.academy_items_list = {
      data: [
        { id: 'i1', project_id: P, kind: 'paper', section: '', title: 'Paper W2', body: '', by_ai: false, url: 'https://doi.org/10.1000/W2', source_id: 'W2', meta: { title: 'Paper W2', authors: ['Ana Rahman'], year: 2022, doi: '10.1000/W2' }, created_at: 'a', updated_at: 'b' },
      ],
    }
    const items = await A.itemsAction(P)
    expect(items?.[0].paper?.authors).toEqual(['Ana Rahman'])
    expect(await A.itemsAction('bad')).toBeNull()
  })
})
