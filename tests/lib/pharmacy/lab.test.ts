import { LAB_PHARMACIES, makeLabPharmacy, sampleDesk, sampleInbox } from '@/components/pharmacy/lab-pharmacy'

describe('the no-sign-in demo pharmacy', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('a question waits, then the sample pharmacist answers', async () => {
    const h = makeLabPharmacy('en')
    const asked = await h.ask('Can I take Napa with Seclo?', ['Napa 500 mg'], 'en')
    expect(asked.ok && asked.list[0].status).toBe('waiting')
    vi.advanceTimersByTime(5000)
    const list = await h.refreshQuestions()
    expect(list[0].status).toBe('open')
    expect(list[0].messages[0].fromPharmacist).toBe(true)
    expect(list[0].pharmacistName).toMatch(/sample/)
  })

  it('a list gets a pickup code, then sample answers, and can be cancelled', async () => {
    const h = makeLabPharmacy('bn')
    const sent = await h.send(LAB_PHARMACIES[0].id, [{ name: 'Napa', amount: '10' }, { name: 'Seclo', amount: '14' }], null)
    expect(sent.ok && sent.code).toMatch(/^[A-Z2-9]{6}$/)
    vi.advanceTimersByTime(5000)
    const [r] = await h.refreshRequests()
    expect(r.status).toBe('answered')
    expect(r.items.map((i) => i.answer)).toEqual(['have', 'no'])
    const after = await h.cancel(r.id)
    expect(after?.[0].status).toBe('cancelled')
  })

  it('the demo stock: search, add, mark out of stock, remove', async () => {
    const h = makeLabPharmacy('en')
    const hits = await h.searchStock('seclo')
    expect(hits?.map((x) => [x.pharmacy.area, x.inStock])).toEqual([
      ['Dhanmondi', true],
      ['Mirpur', false],
    ])
    const added = await h.saveStock(null, { name: 'Alatrol 10 mg', unit: null, price: 35, inStock: true })
    expect(added.ok && added.list.map((x) => x.name)).toContain('Alatrol 10 mg')
    expect(await h.saveStock(null, { name: 'Alatrol 10 mg', unit: null, price: 35, inStock: true })).toEqual({ ok: false, error: 'exists' })
    const item = added.ok ? added.list.find((x) => x.name === 'Alatrol 10 mg') : undefined
    const marked = item ? await h.saveStock(item.id, { ...item, inStock: false }) : null
    expect(marked?.ok && marked.list.find((x) => x.name === 'Alatrol 10 mg')?.inStock).toBe(false)
    expect((await h.deleteStock(item!.id))?.some((x) => x.name === 'Alatrol 10 mg')).toBe(false)
  })

  it('the sample desks start with made-up questions and lists only', () => {
    expect(sampleDesk().every((q) => q.status === 'waiting' && !q.mine)).toBe(true)
    expect(sampleInbox().every((r) => r.status === 'sent' && /^[A-Z0-9]{6}$/.test(r.code))).toBe(true)
  })
})
