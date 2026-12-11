import { vi } from 'vitest'
vi.mock('server-only', () => ({}))

/**
 * The signed-in pages rendered to HTML with a stand-in database, in every state: not joined, waiting for the check,
 * not approved, approved. English and Bangla. This checks the pages build without errors and show the right words.
 */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'

let lang: 'en' | 'bn' = 'en'
let replies: Record<string, { data?: unknown; error?: { message: string } | null }> = {}
const client = {
  rpc: async (fn: string) => ({ data: replies[fn]?.data ?? null, error: replies[fn]?.error ?? null }),
  auth: { getUser: async () => ({ data: { user: { id: 'me' } } }) },
  from: () => {
    const q = { select: () => q, eq: () => q, gte: () => q, order: () => q, limit: () => q, maybeSingle: async () => ({ data: null }), then: (r: (x: unknown) => void) => r({ data: [] }) }
    return q
  },
}
vi.mock('@/lib/health/chat-store', () => ({ db: async () => client }))
vi.mock('@/lib/auth/require-portal', () => ({
  requirePortal: async () => ({ role: 'patient', isDemo: false, consented: true }),
  requireSignedIn: async () => ({ role: 'patient', isDemo: false, consented: true }),
}))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`)
  },
  notFound: () => {
    throw new Error('NOT FOUND')
  },
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => '/patient/medicine',
}))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('@/lib/i18n/server', async () => {
  const { dictionaries } = await import('@/lib/i18n/dictionaries')
  return { getDict: async () => ({ dict: dictionaries[lang], lang }) }
})
vi.mock('@/lib/intelligence/store', () => ({ getProfile: async () => ({ allergies: null }) }))

import { dictionaries } from '@/lib/i18n/dictionaries'
import PharmacistDeskPage from '@/app/(portal)/patient/pharmacist-desk/page'
import PharmacyDeskPage from '@/app/(portal)/patient/pharmacy-desk/page'
import AdminPage from '@/app/(site)/admin/page'
import MedicinePage from '@/app/(portal)/patient/medicine/page'

const ID = '11111111-2222-4333-8444-555555555555'
const html = async (page: () => Promise<unknown>) => renderToString((await page()) as ReturnType<typeof createElement>)
// React puts <!-- --> between joined pieces of text; remove them so whole sentences can be found.
const text = (s: string) => s.replace(/<!-- -->/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')

beforeEach(() => {
  replies = {}
})

describe.each(['en', 'bn'] as const)('pages in %s', (l) => {
  beforeEach(() => {
    lang = l
  })
  const p = dictionaries[l].pharmacy

  it('pharmacist desk: not joined, waiting, not approved, approved', async () => {
    replies.my_pharmacist_status = { data: [] }
    let out = text(await html(PharmacistDeskPage))
    expect(out).toContain(p.join.pharmacistTitle)
    expect(out).toContain('name="reg"')

    replies.my_pharmacist_status = { data: [{ status: 'pending', review_reason: null, reg_number: 'A-1234', workplace: 'Lazz Pharma' }] }
    out = text(await html(PharmacistDeskPage))
    expect(out).toContain(p.desk.waitingTitle)
    expect(out).toContain('A-1234')
    expect(out).not.toContain('name="reg"')

    replies.my_pharmacist_status = { data: [{ status: 'rejected', review_reason: 'Number not found', reg_number: 'A-1234', workplace: 'Lazz' }] }
    out = text(await html(PharmacistDeskPage))
    expect(out).toContain('Number not found')
    expect(out).toContain('value="A-1234"')

    replies.my_pharmacist_status = { data: [{ status: 'approved', review_reason: null, reg_number: 'A-1234', workplace: 'Lazz' }] }
    replies.pharmacist_desk = {
      data: [
        { id: ID, question: 'Can I take Napa with Seclo?', medicines: ['Napa 500 mg'], lang: 'en', status: 'waiting', mine: false, created_at: '2026-12-11T10:00:00Z', last_at: '2026-12-11T10:00:00Z', messages: [] },
      ],
    }
    out = text(await html(PharmacistDeskPage))
    expect(out).toContain(p.desk.rules)
    expect(out).toContain('Can I take Napa with Seclo?')
    expect(out).toContain(p.desk.waitingList)
  })

  it('pharmacy desk: not joined, waiting, approved with a request', async () => {
    replies.my_pharmacy = { data: [] }
    let out = text(await html(PharmacyDeskPage))
    expect(out).toContain(p.join.pharmacyTitle)
    expect(out).toContain('name="licence"')

    const mine = { id: ID, name: 'Shifa Pharmacy', area: 'Dhanmondi', address: 'Road 7', licence: 'DC123', phone: '01711112222', review_reason: null }
    replies.my_pharmacy = { data: [{ ...mine, status: 'pending' }] }
    out = text(await html(PharmacyDeskPage))
    expect(out).toContain(p.desk.waitingTitle)
    expect(out).toContain('DC123')

    replies.my_pharmacy = { data: [{ ...mine, status: 'approved' }] }
    replies.pharmacy_inbox = {
      data: [{ id: ID, code: 'K7M2QX', note: 'after 6 pm', status: 'sent', created_at: '2026-12-11T10:00:00Z', updated_at: '2026-12-11T10:00:00Z', items: [{ id: 1, name: 'Napa', amount: '10', answer: null, price: null }] }],
    }
    replies.my_stock = { data: [{ id: 1, name: 'Napa 500 mg', unit: 'strip of 10', price: 12, in_stock: true, updated_at: '2026-12-11T10:00:00Z' }] }
    out = text(await html(PharmacyDeskPage))
    expect(out).toContain(p.stockDesk.title)
    expect(out).toContain('Napa 500 mg')
    expect(out).toContain('K7M2QX')
    expect(out).toContain(p.desk.answer)
    expect(out).not.toMatch(/rahima|patient_id/i)
  })

  it('the Medicine page shows both parts, with the questions, requests and pharmacies it was given', async () => {
    replies.my_pharmacist_questions = {
      data: [{ id: ID, question: 'Is Seclo before food?', medicines: null, status: 'waiting', pharmacist_name: null, created_at: '2026-12-11T10:00:00Z', last_at: '2026-12-11T10:00:00Z', messages: [] }],
    }
    replies.my_pharmacy_requests = {
      data: [{ id: ID, pharmacy_name: 'Shifa Pharmacy', pharmacy_area: 'Dhanmondi', pharmacy_address: 'Road 7', pharmacy_phone: '01711112222', code: 'K7M2QX', note: null, status: 'sent', created_at: '2026-12-11T10:00:00Z', updated_at: '2026-12-11T10:00:00Z', items: [{ id: 1, name: 'Napa', amount: '10', answer: null, price: null }] }],
    }
    replies.list_pharmacies = { data: [{ id: ID, name: 'Shifa Pharmacy', area: 'Dhanmondi', address: 'Road 7', phone: null }] }
    replies.my_pharmacist_status = { data: [] }
    replies.my_pharmacy = { data: [] }
    const out = text(await html(MedicinePage))
    expect(out).toContain(p.ask.title)
    expect(out).toContain('Is Seclo before food?')
    expect(out).toContain(p.ask.status.waiting)
    expect(out).toContain(p.send.title)
    expect(out).toContain('K7M2QX')
    expect(out).toContain(p.send.status.sent)
    expect(out).toContain('href="/patient/pharmacist-desk"')
    expect(out).toContain(p.join.links.pharmacist)
    expect(out).toContain(p.join.links.pharmacy)
    expect(out).toContain(p.stock.title)
    expect(out).toContain(p.stock.notOfficial)
  })

  it("the owner's page lists pharmacists and pharmacies; anyone else gets not found", async () => {
    replies.admin_doctors = { data: [] }
    replies.admin_pharmacists = {
      data: [{ user_id: ID, name: 'Nadia', email: 'n@example.com', reg_number: 'A-1234', workplace: 'Lazz', languages: ['bn'], status: 'pending', review_reason: null, submitted_at: '2026-12-11T10:00:00Z', reviewed_at: null }],
    }
    replies.admin_pharmacies = {
      data: [{ id: ID, owner_name: 'Karim', email: 'k@example.com', name: 'Shifa Pharmacy', area: 'Dhanmondi', address: 'Road 7', licence: 'DC123', phone: null, status: 'pending', review_reason: null, submitted_at: '2026-12-11T10:00:00Z', reviewed_at: null }],
    }
    const out = text(await html(AdminPage))
    expect(out).toContain(p.admin.pharmacistsTitle)
    expect(out).toContain('A-1234')
    expect(out).toContain('https://pcb.portal.gov.bd')
    expect(out).toContain('Shifa Pharmacy')
    expect(out).toContain('https://dgda.gov.bd')
    replies.admin_doctors = { error: { message: 'not_admin' } }
    await expect(html(AdminPage)).rejects.toThrow('NOT FOUND')
  })
})
