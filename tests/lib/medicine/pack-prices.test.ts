import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))

/** The printed-price (MRP) lookup against a stand-in database that records what was asked. */
const asked: { table?: string; cols?: string; key?: string; limit?: number } = {}
let rows: unknown[] | null = []
const chain = {
  select(cols: string) {
    asked.cols = cols
    return chain
  },
  like(col: string, v: string) {
    asked.key = `${col}=${v}`
    return chain
  },
  order() {
    return chain
  },
  limit(n: number) {
    asked.limit = n
    return Promise.resolve(rows === null ? { data: null, error: { message: 'boom' } } : { data: rows, error: null })
  },
}
vi.mock('@/lib/health/chat-store', () => ({ db: async () => ({ from: (t: string) => ((asked.table = t), chain) }) }))

const { searchPackPrices } = await import('@/lib/medicine/store')

describe('printed pack prices', () => {
  it('matches on letters and digits, so "Napa 500 mg" finds "Napa 500mg Tablet 10pcs"', async () => {
    rows = [{ name: 'Napa 500mg Tablet 10pcs', mrp: '12.00', source: 'ePharma Bangladesh online listing', seen_on: '2026-12-12' }]
    const r = await searchPackPrices('Napa 500 mg')
    expect(asked).toMatchObject({ table: 'pack_prices', key: 'name_key=%napa500mg%', limit: 8 })
    expect(r).toEqual([{ name: 'Napa 500mg Tablet 10pcs', mrp: 12, source: 'ePharma Bangladesh online listing', seenOn: '2026-12-12' }])
  })
  it('asks nothing for a search with no letters or digits it can use', async () => {
    asked.key = undefined
    expect(await searchPackPrices('নাপা')).toEqual([])
    expect(asked.key).toBeUndefined()
  })
  it('a failed lookup says so', async () => {
    rows = null
    expect(await searchPackPrices('seclo')).toBeNull()
  })
})
