import 'server-only'
import { db } from '@/lib/health/chat-store'
import type {
  Answer,
  DeskQuestion,
  InboxRequest,
  ItemInput,
  Message,
  MyQuestion,
  MyRequest,
  PharmacistApplication,
  PharmacyApplication,
  PharmacyChoice,
  RequestItem,
  StockHit,
  StockInput,
  StockItem,
} from './logic'

/**
 * Every call runs as the signed-in person through a database function that checks who is calling
 * (0027_pharmacist_questions.sql, 0028_pharmacy_requests.sql). The tables themselves are closed to the browser.
 */

type Fail = { ok: false; message: string | undefined }

// ---------- Pharmacists ----------

export type Application = { status: 'pending' | 'approved' | 'rejected'; reason: string | null; number: string; workplace: string }

export async function myPharmacistStatus(): Promise<Application | null> {
  const { data } = await (await db()).rpc('my_pharmacist_status')
  const row = ((data ?? []) as { status: Application['status']; review_reason: string | null; reg_number: string; workplace: string }[])[0]
  return row ? { status: row.status, reason: row.review_reason, number: row.reg_number, workplace: row.workplace } : null
}

export async function applyAsPharmacist(a: PharmacistApplication): Promise<{ ok: true } | Fail> {
  const { error } = await (await db()).rpc('apply_as_pharmacist', { p_reg: a.reg, p_workplace: a.workplace, p_languages: a.languages })
  return error ? { ok: false, message: error.message } : { ok: true }
}

function messages(value: unknown): Message[] {
  return Array.isArray(value)
    ? value.map((m: { fromPharmacist: boolean; body: string; at: string }) => ({ fromPharmacist: !!m.fromPharmacist, body: String(m.body), at: String(m.at) }))
    : []
}

export async function askPharmacist(question: string, medicines: string[] | null, lang: 'en' | 'bn'): Promise<{ ok: true } | Fail> {
  const { error } = await (await db()).rpc('ask_pharmacist', { p_question: question, p_medicines: medicines, p_lang: lang })
  return error ? { ok: false, message: error.message } : { ok: true }
}

export async function myQuestions(): Promise<MyQuestion[]> {
  const { data } = await (await db()).rpc('my_pharmacist_questions')
  return (
    (data ?? []) as {
      id: string
      question: string
      medicines: string[] | null
      status: MyQuestion['status']
      pharmacist_name: string | null
      created_at: string
      last_at: string
      messages: unknown
    }[]
  ).map((q) => ({
    id: q.id,
    question: q.question,
    medicines: q.medicines ?? [],
    status: q.status,
    pharmacistName: q.pharmacist_name,
    createdAt: q.created_at,
    lastAt: q.last_at,
    messages: messages(q.messages),
  }))
}

/** The pharmacist desk, or null when the caller is not an approved pharmacist. */
export async function pharmacistDesk(): Promise<DeskQuestion[] | null> {
  const { data, error } = await (await db()).rpc('pharmacist_desk')
  if (error) return null
  return (
    (data ?? []) as {
      id: string
      question: string
      medicines: string[] | null
      lang: 'en' | 'bn'
      status: DeskQuestion['status']
      mine: boolean
      created_at: string
      last_at: string
      messages: unknown
    }[]
  ).map((q) => ({
    id: q.id,
    question: q.question,
    medicines: q.medicines ?? [],
    lang: q.lang,
    status: q.status,
    mine: q.mine,
    createdAt: q.created_at,
    lastAt: q.last_at,
    messages: messages(q.messages),
  }))
}

export async function replyToQuestion(id: string, body: string): Promise<{ ok: true } | Fail> {
  const { error } = await (await db()).rpc('pharmacist_reply', { p_question: id, p_body: body })
  return error ? { ok: false, message: error.message } : { ok: true }
}

export async function closeQuestion(id: string): Promise<boolean> {
  const { data, error } = await (await db()).rpc('close_pharmacist_question', { p_question: id })
  return !error && data === true
}

export async function deleteQuestion(id: string): Promise<boolean> {
  const { data, error } = await (await db()).rpc('delete_my_pharmacist_question', { p_question: id })
  return !error && data === true
}

export type PharmacistApplicant = {
  id: string
  name: string
  email: string
  number: string
  workplace: string
  languages: ('en' | 'bn')[]
  status: 'pending' | 'approved' | 'rejected'
  reason: string | null
  submittedAt: string
  reviewedAt: string | null
}

/** The owner's list; null for anyone else (the database refuses them). */
export async function pharmacistApplications(): Promise<PharmacistApplicant[] | null> {
  const { data, error } = await (await db()).rpc('admin_pharmacists')
  if (error) return null
  return (
    (data ?? []) as {
      user_id: string
      name: string
      email: string
      reg_number: string
      workplace: string
      languages: ('en' | 'bn')[]
      status: PharmacistApplicant['status']
      review_reason: string | null
      submitted_at: string
      reviewed_at: string | null
    }[]
  ).map((d) => ({
    id: d.user_id,
    name: d.name,
    email: d.email,
    number: d.reg_number,
    workplace: d.workplace,
    languages: d.languages,
    status: d.status,
    reason: d.review_reason,
    submittedAt: d.submitted_at,
    reviewedAt: d.reviewed_at,
  }))
}

export async function reviewPharmacist(id: string, decision: 'approved' | 'rejected', reason: string | null): Promise<{ ok: true } | Fail> {
  const { error } = await (await db()).rpc('review_pharmacist', { p_user: id, p_decision: decision, p_reason: reason })
  return error ? { ok: false, message: error.message } : { ok: true }
}

// ---------- Pharmacies ----------

export type MyPharmacy = {
  id: string
  name: string
  area: string
  address: string
  licence: string
  phone: string | null
  status: 'pending' | 'approved' | 'rejected'
  reason: string | null
}

export async function myPharmacy(): Promise<MyPharmacy | null> {
  const { data } = await (await db()).rpc('my_pharmacy')
  const p = ((data ?? []) as (Omit<MyPharmacy, 'reason'> & { review_reason: string | null })[])[0]
  return p ? { id: p.id, name: p.name, area: p.area, address: p.address, licence: p.licence, phone: p.phone, status: p.status, reason: p.review_reason } : null
}

export async function applyAsPharmacy(a: PharmacyApplication): Promise<{ ok: true } | Fail> {
  const { error } = await (await db()).rpc('apply_as_pharmacy', {
    p_name: a.name,
    p_area: a.area,
    p_address: a.address,
    p_licence: a.licence,
    p_phone: a.phone,
  })
  return error ? { ok: false, message: error.message } : { ok: true }
}

export async function listPharmacies(): Promise<PharmacyChoice[]> {
  const { data } = await (await db()).rpc('list_pharmacies')
  return ((data ?? []) as PharmacyChoice[]).map((p) => ({ id: p.id, name: p.name, area: p.area, address: p.address, phone: p.phone }))
}

function items(value: unknown): RequestItem[] {
  return Array.isArray(value)
    ? value.map((i: { id: number; name: string; amount: string; answer: 'have' | 'no' | null; price: number | string | null }) => ({
        id: Number(i.id),
        name: String(i.name),
        amount: String(i.amount),
        answer: i.answer === 'have' || i.answer === 'no' ? i.answer : null,
        price: i.price === null || i.price === undefined ? null : Number(i.price),
      }))
    : []
}

export async function sendRequest(pharmacy: string, list: ItemInput[], note: string | null): Promise<{ ok: true; code: string } | Fail> {
  const { data, error } = await (await db()).rpc('send_pharmacy_request', { p_pharmacy: pharmacy, p_items: list, p_note: note })
  if (error) return { ok: false, message: error.message }
  const row = ((data ?? []) as { id: string; code: string }[])[0]
  return row ? { ok: true, code: row.code } : { ok: false, message: undefined }
}

export async function myRequests(): Promise<MyRequest[]> {
  const { data } = await (await db()).rpc('my_pharmacy_requests')
  return (
    (data ?? []) as {
      id: string
      pharmacy_name: string
      pharmacy_area: string
      pharmacy_address: string
      pharmacy_phone: string | null
      code: string
      note: string | null
      status: MyRequest['status']
      created_at: string
      updated_at: string
      items: unknown
    }[]
  ).map((r) => ({
    id: r.id,
    pharmacy: { name: r.pharmacy_name, area: r.pharmacy_area, address: r.pharmacy_address, phone: r.pharmacy_phone },
    code: r.code,
    note: r.note,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    items: items(r.items),
  }))
}

export async function cancelRequest(id: string): Promise<boolean> {
  const { data, error } = await (await db()).rpc('cancel_pharmacy_request', { p_request: id })
  return !error && data === true
}

/** The pharmacy's inbox, or null when the caller has no approved pharmacy. */
export async function pharmacyInbox(): Promise<InboxRequest[] | null> {
  const { data, error } = await (await db()).rpc('pharmacy_inbox')
  if (error) return null
  return (
    (data ?? []) as { id: string; code: string; note: string | null; status: InboxRequest['status']; created_at: string; updated_at: string; items: unknown }[]
  ).map((r) => ({ id: r.id, code: r.code, note: r.note, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at, items: items(r.items) }))
}

export async function answerRequest(id: string, answers: Answer[]): Promise<{ ok: true } | Fail> {
  const { error } = await (await db()).rpc('answer_pharmacy_request', { p_request: id, p_answers: answers })
  return error ? { ok: false, message: error.message } : { ok: true }
}

export async function setRequestStatus(id: string, status: 'ready' | 'collected' | 'declined'): Promise<boolean> {
  const { data, error } = await (await db()).rpc('set_pharmacy_request_status', { p_request: id, p_status: status })
  return !error && data === true
}

export type PharmacyApplicant = {
  id: string
  ownerName: string
  email: string
  name: string
  area: string
  address: string
  licence: string
  phone: string | null
  status: 'pending' | 'approved' | 'rejected'
  reason: string | null
  submittedAt: string
  reviewedAt: string | null
}

export async function pharmacyApplications(): Promise<PharmacyApplicant[] | null> {
  const { data, error } = await (await db()).rpc('admin_pharmacies')
  if (error) return null
  return (
    (data ?? []) as {
      id: string
      owner_name: string
      email: string
      name: string
      area: string
      address: string
      licence: string
      phone: string | null
      status: PharmacyApplicant['status']
      review_reason: string | null
      submitted_at: string
      reviewed_at: string | null
    }[]
  ).map((p) => ({
    id: p.id,
    ownerName: p.owner_name,
    email: p.email,
    name: p.name,
    area: p.area,
    address: p.address,
    licence: p.licence,
    phone: p.phone,
    status: p.status,
    reason: p.review_reason,
    submittedAt: p.submitted_at,
    reviewedAt: p.reviewed_at,
  }))
}

export async function reviewPharmacy(id: string, decision: 'approved' | 'rejected', reason: string | null): Promise<{ ok: true } | Fail> {
  const { error } = await (await db()).rpc('review_pharmacy', { p_pharmacy: id, p_decision: decision, p_reason: reason })
  return error ? { ok: false, message: error.message } : { ok: true }
}

// ---------- Stock lists ----------

type StockRow = { id: number; name: string; unit: string | null; price: number | string | null; in_stock: boolean; updated_at: string }
const toStock = (s: StockRow): StockItem => ({
  id: Number(s.id),
  name: s.name,
  unit: s.unit,
  price: s.price === null ? null : Number(s.price),
  inStock: s.in_stock,
  updatedAt: s.updated_at,
})

/** The pharmacy's own list, or null when the caller has no approved pharmacy. */
export async function myStock(): Promise<StockItem[] | null> {
  const { data, error } = await (await db()).rpc('my_stock')
  return error ? null : ((data ?? []) as StockRow[]).map(toStock)
}

export async function saveStockItem(id: number | null, item: StockInput): Promise<{ ok: true } | Fail> {
  const { error } = await (await db()).rpc('save_stock_item', { p_id: id, p_name: item.name, p_unit: item.unit, p_price: item.price, p_in_stock: item.inStock })
  return error ? { ok: false, message: error.message } : { ok: true }
}

export async function deleteStockItem(id: number): Promise<boolean> {
  const { data, error } = await (await db()).rpc('delete_stock_item', { p_id: id })
  return !error && data === true
}

export async function searchStock(q: string): Promise<StockHit[] | null> {
  const { data, error } = await (await db()).rpc('search_stock', { q })
  if (error) return null
  return (
    (data ?? []) as {
      pharmacy_id: string
      pharmacy_name: string
      area: string
      address: string
      phone: string | null
      name: string
      unit: string | null
      price: number | string | null
      in_stock: boolean
      updated_at: string
    }[]
  ).map((h) => ({
    pharmacy: { id: h.pharmacy_id, name: h.pharmacy_name, area: h.area, address: h.address, phone: h.phone },
    name: h.name,
    unit: h.unit,
    price: h.price === null ? null : Number(h.price),
    inStock: h.in_stock,
    updatedAt: h.updated_at,
  }))
}
