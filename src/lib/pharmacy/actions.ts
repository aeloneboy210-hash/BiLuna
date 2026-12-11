'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requirePortal, requireSignedIn } from '@/lib/auth/require-portal'
import { parseDecision } from '@/lib/doctor/review'
import { getDict } from '@/lib/i18n/server'
import {
  askError,
  cleanQuestion,
  parsePharmacistApplication,
  parsePharmacyApplication,
  pharmacistJoinError,
  pharmacyJoinError,
  replyError,
  sendError,
  stockError,
  MAX_ITEMS,
  REPLY_MAX,
  type Answer,
  type AskError,
  type DeskQuestion,
  type InboxRequest,
  type ItemInput,
  type MyQuestion,
  type MyRequest,
  type ReplyError,
  type SendError,
  type StockError,
  type StockHit,
  type StockInput,
  type StockItem,
} from './logic'
import {
  answerRequest,
  applyAsPharmacist,
  applyAsPharmacy,
  askPharmacist,
  cancelRequest,
  deleteStockItem,
  myStock,
  saveStockItem,
  searchStock,
  closeQuestion,
  deleteQuestion,
  myQuestions,
  myRequests,
  pharmacistDesk,
  pharmacyInbox,
  replyToQuestion,
  reviewPharmacist,
  reviewPharmacy,
  sendRequest,
  setRequestStatus,
} from './store'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function cleanLines(list: unknown): string[] | null {
  if (!Array.isArray(list) || list.length === 0) return null
  const lines = list
    .slice(0, 30)
    .map((l) => String(l ?? '').trim().slice(0, 120))
    .filter(Boolean)
  return lines.length ? lines : null
}

// ---------- The patient: ask a pharmacist ----------

export type AskResult = { ok: true; list: MyQuestion[] } | { ok: false; error: AskError }

export async function askPharmacistAction(question: string, medicines: string[] | null, lang: 'en' | 'bn'): Promise<AskResult> {
  await requirePortal('patient')
  const q = cleanQuestion(question)
  if (!q) return { ok: false, error: 'badQuestion' }
  const result = await askPharmacist(q, cleanLines(medicines), lang === 'bn' ? 'bn' : 'en')
  if (!result.ok) return { ok: false, error: askError(result.message) }
  return { ok: true, list: await myQuestions() }
}

export type ReplyResult<T> = { ok: true; list: T[] } | { ok: false; error: ReplyError }

export async function patientReplyAction(id: string, body: string): Promise<ReplyResult<MyQuestion>> {
  await requirePortal('patient')
  const b = cleanQuestion(body, 1, REPLY_MAX)
  if (!UUID.test(id) || !b) return { ok: false, error: 'failed' }
  const result = await replyToQuestion(id, b)
  if (!result.ok) return { ok: false, error: replyError(result.message) }
  return { ok: true, list: await myQuestions() }
}

export async function closeMyQuestionAction(id: string): Promise<MyQuestion[] | null> {
  await requirePortal('patient')
  if (!UUID.test(id) || !(await closeQuestion(id))) return null
  return myQuestions()
}

export async function deleteMyQuestionAction(id: string): Promise<MyQuestion[] | null> {
  await requirePortal('patient')
  if (!UUID.test(id) || !(await deleteQuestion(id))) return null
  return myQuestions()
}

export async function refreshMyQuestionsAction(): Promise<MyQuestion[]> {
  await requirePortal('patient')
  return myQuestions()
}

// ---------- The patient: send a list to a pharmacy ----------

export type SendResult = { ok: true; code: string; list: MyRequest[] } | { ok: false; error: SendError }

export async function sendToPharmacyAction(pharmacy: string, list: ItemInput[], note: string | null): Promise<SendResult> {
  await requirePortal('patient')
  if (!UUID.test(pharmacy)) return { ok: false, error: 'noPharmacy' }
  if (!Array.isArray(list) || list.length === 0) return { ok: false, error: 'noItems' }
  if (list.length > MAX_ITEMS) return { ok: false, error: 'tooMany' }
  const items = list.map((i) => ({
    name: String(i?.name ?? '').replace(/\s+/g, ' ').trim(),
    amount: String(i?.amount ?? '').replace(/\s+/g, ' ').trim(),
  }))
  if (items.some((i) => !i.name || i.name.length > 80 || !i.amount || i.amount.length > 40)) return { ok: false, error: 'badItem' }
  const n = note ? String(note).replace(/\s+/g, ' ').trim().slice(0, 300) || null : null
  const result = await sendRequest(pharmacy, items, n)
  if (!result.ok) return { ok: false, error: sendError(result.message) }
  return { ok: true, code: result.code, list: await myRequests() }
}

export async function cancelRequestAction(id: string): Promise<MyRequest[] | null> {
  await requirePortal('patient')
  if (!UUID.test(id) || !(await cancelRequest(id))) return null
  return myRequests()
}

export async function refreshMyRequestsAction(): Promise<MyRequest[]> {
  await requirePortal('patient')
  return myRequests()
}

// ---------- The pharmacist desk ----------

export async function deskReplyAction(id: string, body: string): Promise<ReplyResult<DeskQuestion>> {
  await requirePortal('patient')
  const b = cleanQuestion(body, 1, REPLY_MAX)
  if (!UUID.test(id) || !b) return { ok: false, error: 'failed' }
  const result = await replyToQuestion(id, b)
  if (!result.ok) return { ok: false, error: replyError(result.message) }
  return { ok: true, list: (await pharmacistDesk()) ?? [] }
}

export async function deskCloseAction(id: string): Promise<DeskQuestion[] | null> {
  await requirePortal('patient')
  if (!UUID.test(id) || !(await closeQuestion(id))) return null
  return (await pharmacistDesk()) ?? []
}

export async function refreshDeskAction(): Promise<DeskQuestion[]> {
  await requirePortal('patient')
  return (await pharmacistDesk()) ?? []
}

// ---------- The pharmacy desk ----------

export type AnswerResult = { ok: true; list: InboxRequest[] } | { ok: false; error: 'notAll' | 'badPrice' | 'failed' }

export async function answerRequestAction(id: string, answers: Answer[]): Promise<AnswerResult> {
  await requirePortal('patient')
  if (!UUID.test(id) || !Array.isArray(answers) || answers.length === 0 || answers.length > MAX_ITEMS) return { ok: false, error: 'failed' }
  const clean: Answer[] = []
  for (const a of answers) {
    if (!Number.isInteger(a?.id) || (a.answer !== 'have' && a.answer !== 'no')) return { ok: false, error: 'notAll' }
    const price = a.answer === 'have' && typeof a.price === 'number' ? a.price : null
    if (price !== null && (!Number.isFinite(price) || price < 0 || price > 100000)) return { ok: false, error: 'badPrice' }
    clean.push({ id: a.id, answer: a.answer, price })
  }
  const result = await answerRequest(id, clean)
  if (!result.ok) return { ok: false, error: result.message === 'not_all' ? 'notAll' : result.message === 'bad_answers' ? 'badPrice' : 'failed' }
  return { ok: true, list: (await pharmacyInbox()) ?? [] }
}

export async function moveRequestAction(id: string, status: 'ready' | 'collected' | 'declined'): Promise<InboxRequest[] | null> {
  await requirePortal('patient')
  if (!UUID.test(id) || !['ready', 'collected', 'declined'].includes(status)) return null
  if (!(await setRequestStatus(id, status))) return null
  return (await pharmacyInbox()) ?? []
}

export async function refreshInboxAction(): Promise<InboxRequest[]> {
  await requirePortal('patient')
  return (await pharmacyInbox()) ?? []
}

// ---------- Joining ----------

export type JoinState = { error: string | null }

export async function applyAsPharmacistAction(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const { dict } = await getDict()
  const t = dict.pharmacy.join
  const session = await requireSignedIn()
  if (session.isDemo) return { error: t.errors.demoAccount }
  const parsed = parsePharmacistApplication(formData)
  if (!parsed.ok) return { error: t.errors[parsed.error] }
  const result = await applyAsPharmacist(parsed.value)
  if (!result.ok) return { error: t.errors[pharmacistJoinError(result.message)] }
  redirect('/patient/pharmacist-desk')
}

export async function applyAsPharmacyAction(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const { dict } = await getDict()
  const t = dict.pharmacy.join
  const session = await requireSignedIn()
  if (session.isDemo) return { error: t.errors.demoAccount }
  const parsed = parsePharmacyApplication(formData)
  if (!parsed.ok) return { error: t.errors[parsed.error] }
  const result = await applyAsPharmacy(parsed.value)
  if (!result.ok) return { error: t.errors[pharmacyJoinError(result.message)] }
  redirect('/patient/pharmacy-desk')
}

// ---------- The owner's check ----------

export type DecisionState = { error: string | null }

async function decide(kind: 'pharmacist' | 'pharmacy', formData: FormData): Promise<DecisionState> {
  const { dict } = await getDict()
  const t = dict.admin
  await requireSignedIn()
  const parsed = parseDecision(formData)
  if (!parsed.ok) return { error: t[parsed.error] }
  const { doctor: id, decision, reason } = parsed.value
  const result = kind === 'pharmacist' ? await reviewPharmacist(id, decision, reason) : await reviewPharmacy(id, decision, reason)
  if (!result.ok) return { error: result.message === 'reason_needed' ? t.reasonNeeded : t.failed }
  revalidatePath('/admin')
  return { error: null }
}

export async function decidePharmacistAction(_prev: DecisionState, formData: FormData): Promise<DecisionState> {
  return decide('pharmacist', formData)
}

export async function decidePharmacyAction(_prev: DecisionState, formData: FormData): Promise<DecisionState> {
  return decide('pharmacy', formData)
}

// ---------- Stock lists ----------

/** Patients search BiLuna pharmacies' own stock lists. Null when the search failed. */
export async function searchStockAction(q: string): Promise<StockHit[] | null> {
  await requirePortal('patient')
  const query = String(q ?? '').trim().slice(0, 80)
  if (query.replace(/[^a-z0-9]/gi, '').length < 3) return []
  return searchStock(query)
}

export type StockResult = { ok: true; list: StockItem[] } | { ok: false; error: StockError }

function cleanStock(item: StockInput): StockInput | StockError {
  const name = String(item?.name ?? '').replace(/\s+/g, ' ').trim()
  if (name.length < 2 || name.length > 80) return 'badName'
  const unit = item?.unit ? String(item.unit).replace(/\s+/g, ' ').trim() || null : null
  if (unit && unit.length > 40) return 'badUnit'
  const price = item?.price === null || item?.price === undefined ? null : Number(item.price)
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 100000)) return 'badPrice'
  return { name, unit, price, inStock: item?.inStock !== false }
}

export async function saveStockAction(id: number | null, item: StockInput): Promise<StockResult> {
  await requirePortal('patient')
  if (id !== null && !Number.isInteger(id)) return { ok: false, error: 'failed' }
  const clean = cleanStock(item)
  if (typeof clean === 'string') return { ok: false, error: clean }
  const result = await saveStockItem(id, clean)
  if (!result.ok) return { ok: false, error: stockError(result.message) }
  return { ok: true, list: (await myStock()) ?? [] }
}

export async function deleteStockAction(id: number): Promise<StockItem[] | null> {
  await requirePortal('patient')
  if (!Number.isInteger(id) || !(await deleteStockItem(id))) return null
  return (await myStock()) ?? []
}
