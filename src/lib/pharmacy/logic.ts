/**
 * The pharmacy connection: the form rules (the database checks every one again) and small helpers shared by the
 * screens, the server actions and the tests. Nothing here talks to the database.
 */
import { isActive, type Medicine } from '@/lib/medicine/logic'

// ---------- Ask a pharmacist ----------

export type Message = { fromPharmacist: boolean; body: string; at: string }
export type QuestionStatus = 'waiting' | 'open' | 'closed'
/** A question as its patient sees it. */
export type MyQuestion = {
  id: string
  question: string
  medicines: string[]
  status: QuestionStatus
  pharmacistName: string | null
  createdAt: string
  lastAt: string
  messages: Message[]
}
/** A question as a pharmacist sees it: no name, no account, nothing else about the patient. */
export type DeskQuestion = {
  id: string
  question: string
  medicines: string[]
  lang: 'en' | 'bn'
  status: QuestionStatus
  mine: boolean
  createdAt: string
  lastAt: string
  messages: Message[]
}

export const QUESTION_MIN = 5
export const QUESTION_MAX = 1000
export const REPLY_MAX = 1000

/** Spaces tidied; null when too short or too long. */
export function cleanQuestion(value: unknown, min = QUESTION_MIN, max = QUESTION_MAX): string | null {
  const v = String(value ?? '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return v.length >= min && v.length <= max ? v : null
}

/** The patient's current medicines as short lines a pharmacist can read: "Napa 500 mg · 08:00, 21:00". */
export function medicineLines(medicines: Medicine[], today: string): string[] {
  return medicines
    .filter((m) => isActive(m, today))
    .slice(0, 30)
    .map((m) => {
      const name = [m.name, m.strength].filter(Boolean).join(' ')
      const when = m.times.length ? m.times.join(', ') : ''
      return [name, when].filter(Boolean).join(' · ').slice(0, 120)
    })
}

export type AskError = 'badQuestion' | 'limit' | 'dailyLimit' | 'demoAccount' | 'failed'
const ASK_ERRORS: Record<string, AskError> = {
  bad_question: 'badQuestion',
  limit: 'limit',
  daily_limit: 'dailyLimit',
  demo_account: 'demoAccount',
}
export function askError(message: string | undefined): AskError {
  return (message && ASK_ERRORS[message]) || 'failed'
}

export type ReplyError = 'closed' | 'taken' | 'limit' | 'failed'
export function replyError(message: string | undefined): ReplyError {
  return message === 'closed' || message === 'taken' || message === 'limit' ? message : 'failed'
}

/** Newest activity first, then waiting ones (oldest first) for the desk. */
export function splitDesk(list: DeskQuestion[]): { waiting: DeskQuestion[]; mineOpen: DeskQuestion[]; mineClosed: DeskQuestion[] } {
  return {
    waiting: list.filter((q) => !q.mine && q.status === 'waiting').sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    mineOpen: list.filter((q) => q.mine && q.status === 'open').sort((a, b) => b.lastAt.localeCompare(a.lastAt)),
    mineClosed: list.filter((q) => q.mine && q.status === 'closed').sort((a, b) => b.lastAt.localeCompare(a.lastAt)),
  }
}

/** True when the last word in the thread is the patient's, so the pharmacist owes a reply. */
export function needsReply(q: { status: QuestionStatus; messages: Message[] }): boolean {
  if (q.status === 'waiting') return true
  if (q.status === 'closed') return false
  const last = q.messages[q.messages.length - 1]
  return !last || !last.fromPharmacist
}

// ---------- Joining ----------

const REG = /^[A-Z]{0,4}-?[0-9]{1,7}$/
/** Pharmacy Council registration number: upper case, no spaces ("a- 12345" -> "A-12345"). */
export function cleanReg(value: unknown): string | null {
  const v = String(value ?? '')
    .replace(/\s+/g, '')
    .toUpperCase()
  return REG.test(v) ? v : null
}

const LICENCE = /^[A-Z0-9][A-Z0-9/-]{2,29}$/
/** DGDA drug licence number: upper case, no spaces. */
export function cleanLicence(value: unknown): string | null {
  const v = String(value ?? '')
    .replace(/\s+/g, '')
    .toUpperCase()
  return LICENCE.test(v) ? v : null
}

/** A shop phone number: digits with an optional "+"; spaces and dashes dropped. Empty is allowed (null). */
export function cleanPhone(value: unknown): string | null | false {
  const v = String(value ?? '').replace(/[\s-]+/g, '')
  if (!v) return null
  return /^\+?[0-9]{6,15}$/.test(v) ? v : false
}

function text(value: unknown, min: number, max: number): string | null {
  const v = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  return v.length >= min && v.length <= max ? v : null
}

export type PharmacistApplication = { reg: string; workplace: string; languages: ('en' | 'bn')[] }
export type PharmacistJoinError = 'badReg' | 'badWorkplace' | 'badLanguages' | 'regTaken' | 'alreadyApplied' | 'demoAccount' | 'notAllowed' | 'failed'

export function parsePharmacistApplication(
  form: FormData,
): { ok: true; value: PharmacistApplication } | { ok: false; error: PharmacistJoinError } {
  const reg = cleanReg(form.get('reg'))
  if (!reg) return { ok: false, error: 'badReg' }
  const workplace = text(form.get('workplace'), 2, 120)
  if (!workplace) return { ok: false, error: 'badWorkplace' }
  const raw = form.getAll('languages').map(String)
  const languages = (['en', 'bn'] as const).filter((l) => raw.includes(l))
  if (languages.length === 0 || raw.some((l) => l !== 'en' && l !== 'bn')) return { ok: false, error: 'badLanguages' }
  return { ok: true, value: { reg, workplace, languages } }
}

const PHARMACIST_JOIN_ERRORS: Record<string, PharmacistJoinError> = {
  bad_reg: 'badReg',
  bad_workplace: 'badWorkplace',
  bad_languages: 'badLanguages',
  reg_taken: 'regTaken',
  already_applied: 'alreadyApplied',
  demo_account: 'demoAccount',
  not_allowed: 'notAllowed',
}
export function pharmacistJoinError(message: string | undefined): PharmacistJoinError {
  return (message && PHARMACIST_JOIN_ERRORS[message]) || 'failed'
}

export type PharmacyApplication = { name: string; area: string; address: string; licence: string; phone: string | null }
export type PharmacyJoinError =
  | 'badName'
  | 'badArea'
  | 'badAddress'
  | 'badLicence'
  | 'badPhone'
  | 'licenceTaken'
  | 'alreadyApplied'
  | 'demoAccount'
  | 'notAllowed'
  | 'failed'

export function parsePharmacyApplication(
  form: FormData,
): { ok: true; value: PharmacyApplication } | { ok: false; error: PharmacyJoinError } {
  const name = text(form.get('name'), 2, 80)
  if (!name) return { ok: false, error: 'badName' }
  const area = text(form.get('area'), 2, 60)
  if (!area) return { ok: false, error: 'badArea' }
  const address = text(form.get('address'), 5, 200)
  if (!address) return { ok: false, error: 'badAddress' }
  const licence = cleanLicence(form.get('licence'))
  if (!licence) return { ok: false, error: 'badLicence' }
  const phone = cleanPhone(form.get('phone'))
  if (phone === false) return { ok: false, error: 'badPhone' }
  return { ok: true, value: { name, area, address, licence, phone } }
}

const PHARMACY_JOIN_ERRORS: Record<string, PharmacyJoinError> = {
  bad_name: 'badName',
  bad_area: 'badArea',
  bad_address: 'badAddress',
  bad_licence: 'badLicence',
  bad_phone: 'badPhone',
  licence_taken: 'licenceTaken',
  already_applied: 'alreadyApplied',
  demo_account: 'demoAccount',
  not_allowed: 'notAllowed',
}
export function pharmacyJoinError(message: string | undefined): PharmacyJoinError {
  return (message && PHARMACY_JOIN_ERRORS[message]) || 'failed'
}

// ---------- Sending a list to a pharmacy ----------

export type PharmacyChoice = { id: string; name: string; area: string; address: string; phone: string | null }
export type RequestStatus = 'sent' | 'answered' | 'ready' | 'collected' | 'cancelled' | 'declined'
export type RequestItem = { id: number; name: string; amount: string; answer: 'have' | 'no' | null; price: number | null }
export type MyRequest = {
  id: string
  pharmacy: { name: string; area: string; address: string; phone: string | null }
  code: string
  note: string | null
  status: RequestStatus
  createdAt: string
  updatedAt: string
  items: RequestItem[]
}
export type InboxRequest = Omit<MyRequest, 'pharmacy'>

export const MAX_ITEMS = 20
export type ItemInput = { name: string; amount: string }

/**
 * The lines the patient ticked or typed. Form fields: "pick" (ids of their medicines) with "amount-<id>", and
 * "extra-name-<n>" / "extra-amount-<n>" for medicines not on their list. Empty extra lines are skipped.
 */
export function parseRequestForm(
  form: FormData,
  medicines: { id: string; label: string }[],
): { ok: true; pharmacy: string; items: ItemInput[]; note: string | null } | { ok: false; error: 'noPharmacy' | 'noItems' | 'badItem' | 'tooMany' } {
  const pharmacy = String(form.get('pharmacy') ?? '')
  if (!/^[0-9a-f-]{36}$/i.test(pharmacy)) return { ok: false, error: 'noPharmacy' }
  const items: ItemInput[] = []
  const picked = new Set(form.getAll('pick').map(String))
  for (const m of medicines) {
    if (!picked.has(m.id)) continue
    const amount = text(form.get(`amount-${m.id}`), 1, 40)
    const name = text(m.label, 1, 80)
    if (!amount || !name) return { ok: false, error: 'badItem' }
    items.push({ name, amount })
  }
  for (let n = 0; n < MAX_ITEMS; n++) {
    const rawName = String(form.get(`extra-name-${n}`) ?? '').trim()
    const rawAmount = String(form.get(`extra-amount-${n}`) ?? '').trim()
    if (!rawName && !rawAmount) continue
    const name = text(rawName, 1, 80)
    const amount = text(rawAmount, 1, 40)
    if (!name || !amount) return { ok: false, error: 'badItem' }
    items.push({ name, amount })
  }
  if (items.length === 0) return { ok: false, error: 'noItems' }
  if (items.length > MAX_ITEMS) return { ok: false, error: 'tooMany' }
  const note = text(form.get('note'), 1, 300)
  return { ok: true, pharmacy, items, note }
}

export type SendError = 'noPharmacy' | 'noItems' | 'badItem' | 'tooMany' | 'ownPharmacy' | 'limit' | 'dailyLimit' | 'demoAccount' | 'failed'
const SEND_ERRORS: Record<string, SendError> = {
  no_pharmacy: 'noPharmacy',
  own_pharmacy: 'ownPharmacy',
  bad_items: 'badItem',
  limit: 'limit',
  daily_limit: 'dailyLimit',
  demo_account: 'demoAccount',
}
export function sendError(message: string | undefined): SendError {
  return (message && SEND_ERRORS[message]) || 'failed'
}

export type Answer = { id: number; answer: 'have' | 'no'; price: number | null }
/**
 * The pharmacy's answers from its form: "answer-<itemId>" = have | no, "price-<itemId>" = taka (optional, only for
 * "have"). Every line must be answered.
 */
export function parseAnswerForm(form: FormData, items: { id: number }[]): { ok: true; answers: Answer[] } | { ok: false; error: 'notAll' | 'badPrice' } {
  const answers: Answer[] = []
  for (const item of items) {
    const answer = String(form.get(`answer-${item.id}`) ?? '')
    if (answer !== 'have' && answer !== 'no') return { ok: false, error: 'notAll' }
    const rawPrice = String(form.get(`price-${item.id}`) ?? '').trim()
    let price: number | null = null
    if (answer === 'have' && rawPrice) {
      const n = Number(rawPrice.replace(/,/g, ''))
      if (!Number.isFinite(n) || n < 0 || n > 100000) return { ok: false, error: 'badPrice' }
      price = Math.round(n * 100) / 100
    }
    answers.push({ id: item.id, answer, price })
  }
  return { ok: true, answers }
}

/** The total of the prices the pharmacy gave for what it has; null when it gave none. */
export function requestTotal(items: RequestItem[]): number | null {
  const priced = items.filter((i) => i.answer === 'have' && i.price !== null)
  return priced.length ? Math.round(priced.reduce((s, i) => s + (i.price ?? 0), 0) * 100) / 100 : null
}

export const OPEN_STATUSES: RequestStatus[] = ['sent', 'answered', 'ready']
export const isOpen = (s: RequestStatus) => OPEN_STATUSES.includes(s)

/** What a pharmacy may do next with a request (the database allows the same moves only). */
export function nextMoves(status: RequestStatus): ('answer' | 'ready' | 'collected' | 'declined')[] {
  switch (status) {
    case 'sent':
      return ['answer', 'declined']
    case 'answered':
      return ['answer', 'ready', 'declined']
    case 'ready':
      return ['collected', 'declined']
    default:
      return []
  }
}

/** Pharmacies grouped by area for the picker, in the order the database gives (area, then name). Never ranked. */
export function byArea(list: PharmacyChoice[]): [string, PharmacyChoice[]][] {
  const groups = new Map<string, PharmacyChoice[]>()
  for (const p of list) {
    const key = p.area
    groups.set(key, [...(groups.get(key) ?? []), p])
  }
  return [...groups.entries()]
}

// ---------- Stock and prices at BiLuna pharmacies (the pharmacy's own list, not official) ----------

export type StockItem = { id: number; name: string; unit: string | null; price: number | null; inStock: boolean; updatedAt: string }
export type StockHit = {
  pharmacy: { id: string; name: string; area: string; address: string; phone: string | null }
  name: string
  unit: string | null
  price: number | null
  inStock: boolean
  updatedAt: string
}
export type StockInput = { name: string; unit: string | null; price: number | null; inStock: boolean }
export type StockError = 'badName' | 'badUnit' | 'badPrice' | 'exists' | 'limit' | 'failed'

/** The stock form: name (2-80), pack (optional, up to 40), price in taka (optional), in stock (checkbox). */
export function parseStockForm(form: FormData): { ok: true; value: StockInput } | { ok: false; error: StockError } {
  const name = text(form.get('name'), 2, 80)
  if (!name) return { ok: false, error: 'badName' }
  const rawUnit = String(form.get('unit') ?? '').trim()
  const unit = rawUnit ? text(rawUnit, 1, 40) : null
  if (rawUnit && !unit) return { ok: false, error: 'badUnit' }
  const rawPrice = String(form.get('price') ?? '').replace(/,/g, '').trim()
  let price: number | null = null
  if (rawPrice) {
    const n = Number(rawPrice)
    if (!Number.isFinite(n) || n < 0 || n > 100000) return { ok: false, error: 'badPrice' }
    price = Math.round(n * 100) / 100
  }
  return { ok: true, value: { name, unit, price, inStock: form.get('inStock') === 'on' || form.get('inStock') === 'true' } }
}

const STOCK_ERRORS: Record<string, StockError> = { bad_name: 'badName', bad_unit: 'badUnit', bad_price: 'badPrice', exists: 'exists', limit: 'limit' }
export function stockError(message: string | undefined): StockError {
  return (message && STOCK_ERRORS[message]) || 'failed'
}

/** Search results grouped by pharmacy, keeping the order the database gives (in stock first, then area, then name). */
export function stockByPharmacy(hits: StockHit[]): { pharmacy: StockHit['pharmacy']; items: StockHit[] }[] {
  const groups = new Map<string, { pharmacy: StockHit['pharmacy']; items: StockHit[] }>()
  for (const h of hits) {
    const g = groups.get(h.pharmacy.id) ?? { pharmacy: h.pharmacy, items: [] }
    g.items.push(h)
    groups.set(h.pharmacy.id, g)
  }
  return [...groups.values()]
}
