import { vi } from 'vitest'
vi.mock('server-only', () => ({}))

/** The owner's Update buttons and the public look-ups, against a stand-in database and stand-in DGDA pages. */
const calls: { fn: string; args: Record<string, unknown> }[] = []
let admin = true
let saveError: { message: string } | null = null
const client = {
  rpc: async (fn: string, args: Record<string, unknown> = {}) => {
    calls.push({ fn, args })
    if (fn === 'am_i_admin') return { data: admin, error: null }
    if (fn === 'admin_save_register_page') return { data: (args.p_rows as unknown[]).length, error: saveError }
    if (fn === 'admin_finish_register') return { data: 39191, error: saveError }
    if (fn === 'admin_save_alerts') return { data: (args.p_rows as unknown[]).length, error: saveError }
    if (fn === 'dgda_lookup') return { data: [{ trade_name: 'Napa', generic: 'Paracetamol 500 mg', form: 'Tablet', company: 'Beximco', dar_number: '006', exact: true }], error: null }
    if (fn === 'dgda_by_dar') return { data: [], error: null }
    return { data: null, error: { message: 'unknown' } }
  },
}
vi.mock('@/lib/health/chat-store', () => ({ db: async () => client }))
vi.mock('@/lib/auth/require-portal', () => ({ requireSignedIn: async () => ({ role: 'patient' }) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

const VIEW = (id: number, product: string, date: string) =>
  `<span class="data-label">Product name:</span> <span class="data-value">${product}</span> <span class="data-label">Source authority:</span> <span class="data-value">DGDA</span> <span class="data-label">Date issued:</span> <span class="data-value">${date}</span> <span class="data-label">Batch / lot no.:</span> <span class="data-value">B${id}</span>`

const fetchMock = vi.fn(async (url: string) => {
  if (url.includes('concepts/?limit=1') && !url.includes('verbose')) return new Response('[]', { headers: { num_found: '1500' } })
  if (url.endsWith('/sources/DGDA-Drugs/')) return Response.json({ updated_on: '2026-10-14T20:07:57Z' })
  if (url.includes('verbose=true&page=')) return Response.json([{ id: 'a--napa', extras: { trade_name: 'Napa', dar_number: '006' } }])
  if (url.endsWith('/alerts/list')) return new Response('<tr data-url="https://mpcas.dgdagov.info/alerts/view/25"></tr><tr data-url="x/alerts/view/11"></tr>')
  if (url.endsWith('/view/25')) return new Response(VIEW(25, 'Ciproquin 500', '24-05-2026'))
  if (url.endsWith('/view/11')) return new Response(VIEW(11, 'Margarito', '—'))
  return new Response('', { status: 404 })
})
vi.stubGlobal('fetch', fetchMock)

import * as actions from '@/lib/dgda/actions'

beforeEach(() => {
  calls.length = 0
  admin = true
  saveError = null
})

describe('public look-ups', () => {
  it('searches by name and refuses very short names without asking the database', async () => {
    expect(await actions.dgdaSearchAction('Napa')).toHaveLength(1)
    expect(calls[0]).toEqual({ fn: 'dgda_lookup', args: { q: 'Napa' } })
    calls.length = 0
    expect(await actions.dgdaSearchAction('Na')).toEqual([])
    expect(await actions.dgdaDarAction('12')).toEqual([])
    expect(calls).toEqual([])
  })
})

describe("the owner's Update buttons", () => {
  it('the register: start, one page, finish', async () => {
    const start = await actions.startRegisterUpdateAction()
    expect(start).toMatchObject({ ok: true, total: 1500, pages: 2, updated: '2026-10-14' })
    if (!start.ok) return
    expect(await actions.registerPageAction(1, start.started)).toBe(1)
    const saved = calls.find((c) => c.fn === 'admin_save_register_page')
    expect(saved?.args.p_rows).toEqual([{ id: 'a--napa', dar: '006', trade: 'Napa', generic: null, form: null, company: null, flag: null }])
    expect(await actions.finishRegisterAction(start.started, 1500, '2026-10-14')).toBe(39191)
  })

  it('the alerts: only real, dated alerts are saved', async () => {
    expect(await actions.updateAlertsAction()).toBe(1)
    const saved = calls.find((c) => c.fn === 'admin_save_alerts')
    expect((saved?.args.p_rows as { product: string; sourceId: number }[]).map((r) => [r.product, r.sourceId])).toEqual([['Ciproquin 500', 25]])
  })

  it('nobody else can start an update, and BiLuna fetches nothing for them', async () => {
    admin = false
    fetchMock.mockClear()
    expect(await actions.startRegisterUpdateAction()).toEqual({ ok: false })
    expect(await actions.registerPageAction(1, new Date().toISOString())).toBeNull()
    expect(await actions.updateAlertsAction()).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('a refused save is reported, and bad page numbers are refused', async () => {
    saveError = { message: 'incomplete' }
    expect(await actions.finishRegisterAction(new Date().toISOString(), 1500, null)).toBe('incomplete')
    expect(await actions.registerPageAction(0, new Date().toISOString())).toBeNull()
    expect(await actions.registerPageAction(1, 'not a date')).toBeNull()
  })
})
