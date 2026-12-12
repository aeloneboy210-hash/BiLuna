import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))

import { withRefusalLog } from '@/lib/security/refusal-log'

/** A stand-in database client whose rpc returns a thenable, like the real one. */
function fakeClient(replies: Record<string, { data?: unknown; error?: { message: string } | null }>) {
  const calls: { fn: string; args?: Record<string, unknown> }[] = []
  const client = {
    rpc(fn: string, args?: Record<string, unknown>) {
      calls.push({ fn, args })
      const res = { data: replies[fn]?.data ?? null, error: replies[fn]?.error ?? null }
      return { then: (ok?: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(res).then(ok, bad) }
    },
  }
  return { client: withRefusalLog(client), calls }
}

describe('refused requests are recorded', () => {
  it('a refusal is logged with the function and the code, and the caller still sees the refusal', async () => {
    const { client, calls } = fakeClient({ admin_doctors: { error: { message: 'not_admin' } } })
    const res = (await client.rpc('admin_doctors')) as { error: { message: string } }
    expect(res.error.message).toBe('not_admin')
    expect(calls).toEqual([{ fn: 'admin_doctors', args: undefined }, { fn: 'log_refusal', args: { p_function: 'admin_doctors', p_code: 'not_admin' } }])
  })
  it('ordinary errors and successes are not logged as refusals', async () => {
    const { client, calls } = fakeClient({ save_x: { error: { message: 'bad_title' } }, list_x: { data: [] } })
    await client.rpc('save_x')
    await client.rpc('list_x')
    expect(calls.map((c) => c.fn)).toEqual(['save_x', 'list_x'])
  })
  it('a failure to record the refusal never breaks the page', async () => {
    const calls: string[] = []
    const client = withRefusalLog({
      rpc(fn: string) {
        calls.push(fn)
        if (fn === 'log_refusal') return Promise.reject(new Error('down'))
        return { then: (ok?: (v: unknown) => unknown) => Promise.resolve({ data: null, error: { message: 'not_allowed' } }).then(ok) }
      },
    })
    const res = (await client.rpc('my_stock')) as { error: { message: string } }
    expect(res.error.message).toBe('not_allowed')
    expect(calls).toEqual(['my_stock', 'log_refusal'])
  })
})

let rows: { service: string; suspended: boolean }[] | null = []
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ from: () => ({ select: async () => (rows === null ? { data: null, error: { message: 'down' } } : { data: rows, error: null }) }) }),
}))
const { serviceSuspended, forgetSwitches } = await import('@/lib/security/switches')

describe('off switches', () => {
  beforeEach(() => forgetSwitches())
  it('a suspended service is reported as suspended; others stay on', async () => {
    rows = [
      { service: 'ai', suspended: true },
      { service: 'maps', suspended: false },
    ]
    expect(await serviceSuspended('ai')).toBe(true)
    expect(await serviceSuspended('maps')).toBe(false)
  })
  it('if the switches cannot be read, services stay on (a switch can only turn things off)', async () => {
    rows = null
    expect(await serviceSuspended('papers')).toBe(false)
  })
})
