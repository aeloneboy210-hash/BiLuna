import { vi } from 'vitest'
vi.mock('server-only', () => ({}))

/**
 * The server side of the pharmacy connection against a stand-in database that accepts only the real function names
 * and argument names (copied from the live database on 11 Dec) and answers in the real column shapes.
 */
const SIGNATURES: Record<string, string[]> = {
  apply_as_pharmacist: ['p_reg', 'p_workplace', 'p_languages'],
  my_pharmacist_status: [],
  admin_pharmacists: [],
  review_pharmacist: ['p_user', 'p_decision', 'p_reason'],
  ask_pharmacist: ['p_question', 'p_medicines', 'p_lang'],
  my_pharmacist_questions: [],
  pharmacist_desk: [],
  pharmacist_reply: ['p_question', 'p_body'],
  close_pharmacist_question: ['p_question'],
  delete_my_pharmacist_question: ['p_question'],
  apply_as_pharmacy: ['p_name', 'p_area', 'p_address', 'p_licence', 'p_phone'],
  my_pharmacy: [],
  admin_pharmacies: [],
  review_pharmacy: ['p_pharmacy', 'p_decision', 'p_reason'],
  list_pharmacies: [],
  send_pharmacy_request: ['p_pharmacy', 'p_items', 'p_note'],
  my_pharmacy_requests: [],
  cancel_pharmacy_request: ['p_request'],
  pharmacy_inbox: [],
  answer_pharmacy_request: ['p_request', 'p_answers'],
  set_pharmacy_request_status: ['p_request', 'p_status'],
  my_stock: [],
  save_stock_item: ['p_id', 'p_name', 'p_unit', 'p_price', 'p_in_stock'],
  delete_stock_item: ['p_id'],
  search_stock: ['q'],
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
vi.mock('@/lib/health/chat-store', () => ({ db: async () => client }))
vi.mock('@/lib/auth/require-portal', () => ({
  requirePortal: async () => ({ role: 'patient', isDemo: false, consented: true }),
  requireSignedIn: async () => ({ role: 'patient', isDemo: false, consented: true }),
}))
const redirects: string[] = []
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    redirects.push(to)
    throw new Error(`REDIRECT ${to}`)
  },
  notFound: () => {
    throw new Error('NOT FOUND')
  },
}))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('@/lib/i18n/server', async () => {
  const { dictionaries } = await import('@/lib/i18n/dictionaries')
  return { getDict: async () => ({ dict: dictionaries.en, lang: 'en' }) }
})

import * as actions from '@/lib/pharmacy/actions'
import { dictionaries } from '@/lib/i18n/dictionaries'

const ID = '11111111-2222-4333-8444-555555555555'
const fd = (entries: [string, string][]) => {
  const f = new FormData()
  for (const [k, v] of entries) f.append(k, v)
  return f
}
const question = {
  id: ID,
  question: 'Can I take Napa with Seclo?',
  medicines: ['Napa 500 mg · 08:00'],
  status: 'open',
  pharmacist_name: 'Nadia',
  created_at: '2026-12-11T10:00:00Z',
  last_at: '2026-12-11T10:05:00Z',
  messages: [{ fromPharmacist: true, body: 'Yes', at: '2026-12-11T10:05:00Z' }],
}
const request = {
  id: ID,
  pharmacy_name: 'Shifa',
  pharmacy_area: 'Dhanmondi',
  pharmacy_address: 'Road 7',
  pharmacy_phone: null,
  code: 'K7M2QX',
  note: null,
  status: 'answered',
  created_at: '2026-12-11T10:00:00Z',
  updated_at: '2026-12-11T10:05:00Z',
  items: [{ id: 7, name: 'Napa', amount: '10', answer: 'have', price: '12.50' }],
}

beforeEach(() => {
  calls.length = 0
  redirects.length = 0
  replies = {}
})

describe('patient: ask a pharmacist', () => {
  it('sends the tidied question and list, and returns the fresh list', async () => {
    replies.my_pharmacist_questions = { data: [question] }
    const r = await actions.askPharmacistAction('  Can I take   Napa with Seclo? ', ['Napa 500 mg · 08:00', '  '], 'en')
    expect(calls[0]).toEqual({ fn: 'ask_pharmacist', args: { p_question: 'Can I take Napa with Seclo?', p_medicines: ['Napa 500 mg · 08:00'], p_lang: 'en' } })
    expect(r.ok && r.list[0]).toMatchObject({ id: ID, status: 'open', pharmacistName: 'Nadia', messages: [{ fromPharmacist: true, body: 'Yes' }] })
  })

  it('sends no list when none is added, and shows the database refusal', async () => {
    replies.ask_pharmacist = { error: { message: 'limit' } }
    expect(await actions.askPharmacistAction('A longer question', [], 'bn')).toEqual({ ok: false, error: 'limit' })
    expect(calls[0].args).toEqual({ p_question: 'A longer question', p_medicines: null, p_lang: 'bn' })
  })

  it('refuses a too-short question before asking the database', async () => {
    expect(await actions.askPharmacistAction('hi', null, 'en')).toEqual({ ok: false, error: 'badQuestion' })
    expect(calls).toEqual([])
  })

  it('replies, closes and deletes only with a proper id', async () => {
    replies.my_pharmacist_questions = { data: [question] }
    expect((await actions.patientReplyAction(ID, ' Thanks ')).ok).toBe(true)
    expect(calls[0]).toEqual({ fn: 'pharmacist_reply', args: { p_question: ID, p_body: 'Thanks' } })
    replies.pharmacist_reply = { error: { message: 'closed' } }
    expect(await actions.patientReplyAction(ID, 'more')).toEqual({ ok: false, error: 'closed' })
    expect(await actions.patientReplyAction('not-an-id', 'more')).toEqual({ ok: false, error: 'failed' })
    replies.close_pharmacist_question = { data: true }
    expect(await actions.closeMyQuestionAction(ID)).toHaveLength(1)
    replies.delete_my_pharmacist_question = { data: false }
    expect(await actions.deleteMyQuestionAction(ID)).toBeNull()
  })
})

describe('patient: send a list to a pharmacy', () => {
  it('sends tidied lines and returns the pickup code and the list with numbers', async () => {
    replies.send_pharmacy_request = { data: [{ id: ID, code: 'K7M2QX' }] }
    replies.my_pharmacy_requests = { data: [request] }
    const r = await actions.sendToPharmacyAction(ID, [{ name: ' Napa  500 mg ', amount: '10 tablets' }], '  after 6 pm ')
    expect(calls[0]).toEqual({
      fn: 'send_pharmacy_request',
      args: { p_pharmacy: ID, p_items: [{ name: 'Napa 500 mg', amount: '10 tablets' }], p_note: 'after 6 pm' },
    })
    expect(r.ok && r.code).toBe('K7M2QX')
    expect(r.ok && r.list[0].items[0]).toEqual({ id: 7, name: 'Napa', amount: '10', answer: 'have', price: 12.5 })
    expect(r.ok && r.list[0].pharmacy).toEqual({ name: 'Shifa', area: 'Dhanmondi', address: 'Road 7', phone: null })
  })

  it('refuses bad input before the database, and shows its refusals', async () => {
    expect(await actions.sendToPharmacyAction('x', [{ name: 'Napa', amount: '1' }], null)).toEqual({ ok: false, error: 'noPharmacy' })
    expect(await actions.sendToPharmacyAction(ID, [], null)).toEqual({ ok: false, error: 'noItems' })
    expect(await actions.sendToPharmacyAction(ID, [{ name: 'Napa', amount: '' }], null)).toEqual({ ok: false, error: 'badItem' })
    expect(await actions.sendToPharmacyAction(ID, Array.from({ length: 21 }, () => ({ name: 'a', amount: '1' })), null)).toEqual({ ok: false, error: 'tooMany' })
    expect(calls).toEqual([])
    replies.send_pharmacy_request = { error: { message: 'own_pharmacy' } }
    expect(await actions.sendToPharmacyAction(ID, [{ name: 'Napa', amount: '1' }], null)).toEqual({ ok: false, error: 'ownPharmacy' })
  })

  it('cancels', async () => {
    replies.cancel_pharmacy_request = { data: true }
    replies.my_pharmacy_requests = { data: [request] }
    expect(await actions.cancelRequestAction(ID)).toHaveLength(1)
    expect(calls[0]).toEqual({ fn: 'cancel_pharmacy_request', args: { p_request: ID } })
  })
})

describe('desks', () => {
  it('a pharmacist replies; a non-pharmacist gets an empty desk, not an error page', async () => {
    replies.pharmacist_desk = { data: [{ ...question, lang: 'bn', mine: true }] }
    const r = await actions.deskReplyAction(ID, 'Take it after food')
    expect(r.ok && r.list[0]).toMatchObject({ mine: true, lang: 'bn' })
    replies.pharmacist_desk = { error: { message: 'not_pharmacist' } }
    expect(await actions.refreshDeskAction()).toEqual([])
    replies.pharmacist_reply = { error: { message: 'taken' } }
    expect(await actions.deskReplyAction(ID, 'x')).toEqual({ ok: false, error: 'taken' })
  })

  it('a pharmacy answers with numbers, then moves the request on', async () => {
    replies.pharmacy_inbox = { data: [{ ...request, pharmacy_name: undefined }] }
    const r = await actions.answerRequestAction(ID, [
      { id: 7, answer: 'have', price: 12.5 },
      { id: 8, answer: 'no', price: 99 },
    ])
    expect(calls[0].args).toEqual({
      p_request: ID,
      p_answers: [
        { id: 7, answer: 'have', price: 12.5 },
        { id: 8, answer: 'no', price: null },
      ],
    })
    expect(r.ok).toBe(true)
    expect(await actions.answerRequestAction(ID, [{ id: 7, answer: 'have', price: -1 }])).toEqual({ ok: false, error: 'badPrice' })
    replies.answer_pharmacy_request = { error: { message: 'not_all' } }
    expect(await actions.answerRequestAction(ID, [{ id: 7, answer: 'have', price: null }])).toEqual({ ok: false, error: 'notAll' })
    replies.set_pharmacy_request_status = { data: true }
    expect(await actions.moveRequestAction(ID, 'ready')).toHaveLength(1)
    expect(await actions.moveRequestAction(ID, 'sent' as never)).toBeNull()
  })
})

describe('joining and the owner\'s check', () => {
  const t = dictionaries.en.pharmacy.join

  it('a pharmacist joins and is taken to the desk', async () => {
    await expect(
      actions.applyAsPharmacistAction({ error: null }, fd([['reg', 'a- 1234'], ['workplace', 'Lazz Pharma'], ['languages', 'bn']])),
    ).rejects.toThrow('REDIRECT /patient/pharmacist-desk')
    expect(calls[0]).toEqual({ fn: 'apply_as_pharmacist', args: { p_reg: 'A-1234', p_workplace: 'Lazz Pharma', p_languages: ['bn'] } })
    replies.apply_as_pharmacist = { error: { message: 'reg_taken' } }
    expect(await actions.applyAsPharmacistAction({ error: null }, fd([['reg', 'A-1234'], ['workplace', 'Lazz'], ['languages', 'en']]))).toEqual({ error: t.errors.regTaken })
  })

  it('a pharmacy joins and is taken to its desk', async () => {
    await expect(
      actions.applyAsPharmacyAction(
        { error: null },
        fd([['name', 'Shifa Pharmacy'], ['area', 'Dhanmondi'], ['address', 'Road 7, Dhanmondi'], ['licence', 'dc 123'], ['phone', '017-1111 2222']]),
      ),
    ).rejects.toThrow('REDIRECT /patient/pharmacy-desk')
    expect(calls[0].args).toEqual({ p_name: 'Shifa Pharmacy', p_area: 'Dhanmondi', p_address: 'Road 7, Dhanmondi', p_licence: 'DC123', p_phone: '01711112222' })
    expect(await actions.applyAsPharmacyAction({ error: null }, fd([['name', 'S']]))).toEqual({ error: t.errors.badName })
  })

  it('the owner approves or rejects (a reason is needed to reject)', async () => {
    expect(await actions.decidePharmacistAction({ error: null }, fd([['doctor', ID], ['decision', 'approved']]))).toEqual({ error: null })
    expect(calls[0]).toEqual({ fn: 'review_pharmacist', args: { p_user: ID, p_decision: 'approved', p_reason: null } })
    expect(await actions.decidePharmacyAction({ error: null }, fd([['doctor', ID], ['decision', 'rejected']]))).toEqual({
      error: dictionaries.en.admin.reasonNeeded,
    })
    expect(await actions.decidePharmacyAction({ error: null }, fd([['doctor', ID], ['decision', 'rejected'], ['reason', 'Licence not found']]))).toEqual({ error: null })
    expect(calls[1]).toEqual({ fn: 'review_pharmacy', args: { p_pharmacy: ID, p_decision: 'rejected', p_reason: 'Licence not found' } })
    replies.review_pharmacy = { error: { message: 'not_admin' } }
    expect(await actions.decidePharmacyAction({ error: null }, fd([['doctor', ID], ['decision', 'approved']]))).toEqual({ error: dictionaries.en.admin.failed })
  })
})

describe('reading for the pages', () => {
  it('maps every page query', async () => {
    const store = await import('@/lib/pharmacy/store')
    replies.my_pharmacist_status = { data: [{ status: 'pending', review_reason: null, reg_number: 'A-1', workplace: 'X' }] }
    expect(await store.myPharmacistStatus()).toEqual({ status: 'pending', reason: null, number: 'A-1', workplace: 'X' })
    replies.my_pharmacy = { data: [] }
    expect(await store.myPharmacy()).toBeNull()
    replies.list_pharmacies = { data: [{ id: ID, name: 'Shifa', area: 'Dhanmondi', address: 'Road 7', phone: null }] }
    expect(await store.listPharmacies()).toHaveLength(1)
    replies.admin_pharmacists = { error: { message: 'not_admin' } }
    expect(await store.pharmacistApplications()).toBeNull()
    replies.admin_pharmacies = {
      data: [{ id: ID, owner_name: 'A', email: 'a@x', name: 'Shifa', area: 'D', address: 'R', licence: 'DC1', phone: null, status: 'pending', review_reason: null, submitted_at: 's', reviewed_at: null }],
    }
    expect((await store.pharmacyApplications())?.[0]).toMatchObject({ ownerName: 'A', licence: 'DC1' })
    replies.pharmacy_inbox = { error: { message: 'not_pharmacy' } }
    expect(await store.pharmacyInbox()).toBeNull()
  })
})

describe('stock lists', () => {
  it('a pharmacy saves an item (tidied) and gets its list back with numbers', async () => {
    replies.my_stock = { data: [{ id: 3, name: 'Napa 500 mg', unit: 'strip of 10', price: '12.50', in_stock: true, updated_at: '2026-12-11T10:00:00Z' }] }
    const r = await actions.saveStockAction(null, { name: '  Napa   500 mg ', unit: ' strip of 10 ', price: 12.5, inStock: true })
    expect(calls[0]).toEqual({ fn: 'save_stock_item', args: { p_id: null, p_name: 'Napa 500 mg', p_unit: 'strip of 10', p_price: 12.5, p_in_stock: true } })
    expect(r.ok && r.list[0]).toEqual({ id: 3, name: 'Napa 500 mg', unit: 'strip of 10', price: 12.5, inStock: true, updatedAt: '2026-12-11T10:00:00Z' })
    expect(await actions.saveStockAction(null, { name: 'N', unit: null, price: null, inStock: true })).toEqual({ ok: false, error: 'badName' })
    expect(await actions.saveStockAction(null, { name: 'Napa', unit: null, price: -1, inStock: true })).toEqual({ ok: false, error: 'badPrice' })
    replies.save_stock_item = { error: { message: 'exists' } }
    expect(await actions.saveStockAction(null, { name: 'Napa', unit: null, price: null, inStock: true })).toEqual({ ok: false, error: 'exists' })
    replies.delete_stock_item = { data: true }
    expect(await actions.deleteStockAction(3)).toHaveLength(1)
    expect(await actions.deleteStockAction(1.5)).toBeNull()
  })

  it('patients search; very short searches never reach the database', async () => {
    replies.search_stock = {
      data: [{ pharmacy_id: ID, pharmacy_name: 'Shifa', area: 'Dhanmondi', address: 'Road 7', phone: null, name: 'Napa 500 mg', unit: null, price: null, in_stock: false, updated_at: 'x' }],
    }
    const hits = await actions.searchStockAction('napa')
    expect(hits?.[0]).toEqual({ pharmacy: { id: ID, name: 'Shifa', area: 'Dhanmondi', address: 'Road 7', phone: null }, name: 'Napa 500 mg', unit: null, price: null, inStock: false, updatedAt: 'x' })
    calls.length = 0
    expect(await actions.searchStockAction('na')).toEqual([])
    expect(calls).toEqual([])
  })
})
