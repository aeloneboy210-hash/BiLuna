/**
 * Official DGDA data in BiLuna: matching a patient's medicines against the DGDA register copy and DGDA's recall and
 * safety alerts, and reading DGDA's public pages when the owner updates the copies. Pure functions, no database.
 *
 * Wording rule: a match in the register only means the name or number is registered. It never proves a pack is genuine,
 * and a recall is usually for certain batches only.
 */
import { isActive, type Medicine } from '@/lib/medicine/logic'

/** Lower case, letters and digits only. The database uses the same rule (public.dgda_key). */
export function dgdaKey(s: string | null | undefined): string {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

export type RegisterRow = { tradeName: string; generic: string | null; form: string | null; company: string | null; dar: string | null; exact: boolean }

/** Same product listed twice (made at two factories) shows once. */
export function uniqueRows<T extends Omit<RegisterRow, 'exact'>>(rows: T[]): T[] {
  const seen = new Set<string>()
  return rows.filter((r) => {
    const k = `${dgdaKey(r.tradeName)}|${dgdaKey(r.generic)}|${dgdaKey(r.form)}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** The numbers in a strength ("500 mg" -> ["500"], "500/65 mg" -> ["500", "65"]). */
function strengthNumbers(strength: string): string[] {
  return (strength.match(/\d+(?:\.\d+)?/g) ?? []).filter((n) => n !== '0')
}

/** True when every number of the patient's strength appears in the registered generic text. */
export function strengthMatches(generic: string | null, strength: string): boolean {
  const nums = strengthNumbers(strength)
  if (!nums.length || !generic) return false
  const inGeneric = new Set(generic.match(/\d+(?:\.\d+)?/g) ?? [])
  return nums.every((n) => inGeneric.has(n))
}

export type RegisterStatus =
  /** The exact name is registered; `best` is the product with the same strength when there is one. */
  | { kind: 'found'; best: Omit<RegisterRow, 'exact'>; strengthMatched: boolean; others: number }
  /** Only longer names start with it ("Napa" typed, "Napa Extend" registered). */
  | { kind: 'similar'; names: string[] }
  | { kind: 'notFound' }
  /** Too short to check. */
  | { kind: 'skip' }

/**
 * How well a registered product fits what the patient wrote: the same strength numbers (exactly, not just among more),
 * and the same ingredient words. "Napa 500 mg, Paracetamol" fits "Paracetamol 500 mg" better than "Caffeine +
 * Paracetamol 65 mg + 500 mg".
 */
function fit(r: Pick<RegisterRow, 'generic'>, strength: string, ingredient: string): number {
  if (!strengthMatches(r.generic, strength)) return 0
  const mine = new Set(strengthNumbers(strength))
  const theirs = new Set(r.generic?.match(/\d+(?:\.\d+)?/g) ?? [])
  let score = 2 + (mine.size === theirs.size ? 2 : 0)
  const words = ingredient.toLowerCase().match(/[a-z]{4,}/g) ?? []
  const generic = (r.generic ?? '').toLowerCase()
  if (words.length && words.every((w) => generic.includes(w))) score += 1
  return score
}

export function registerStatus(name: string, strength: string, rows: RegisterRow[], ingredient = ''): RegisterStatus {
  if (dgdaKey(name).length < 3) return { kind: 'skip' }
  const exact = uniqueRows(rows.filter((r) => r.exact))
  if (exact.length) {
    const ranked = exact.map((r) => ({ r, score: fit(r, strength, ingredient) })).sort((a, b) => b.score - a.score)
    const same = ranked[0].score > 0 ? ranked[0].r : undefined
    const best = same ?? exact[0]
    return { kind: 'found', best: { tradeName: best.tradeName, generic: best.generic, form: best.form, company: best.company, dar: best.dar }, strengthMatched: !!same, others: exact.length - 1 }
  }
  const names = [...new Set(rows.map((r) => r.tradeName))].slice(0, 5)
  return names.length ? { kind: 'similar', names } : { kind: 'notFound' }
}

// ---------- Recalls and safety alerts ----------

export type Alert = {
  id: number | null
  product: string
  generic: string | null
  manufacturer: string | null
  batches: string | null
  source: string
  riskClass: string | null
  alertType: string
  issuedOn: string | null
  status: string | null
  reason: string | null
  action: string | null
  url: string | null
}

const FORM_PREFIX = /^(tab|tabs|tablet|cap|caps|capsule|syp|syr|syrup|inj|injection|susp|suspension|cream|oint|ointment|drops?)\.?\s+|^(tab|cap|syp|syr|inj|susp)\./i
const STRENGTH_TAIL = /\s+\d+(\.\d+)?\s*(mg|mcg|µg|g|gm|ml|iu|%)?(\s.*)?$/i

/** The names in an alert's product field, without "Tab." and the strength ("Tab.Verizith 500 mg" -> ["verizith"]). */
export function alertNameKeys(product: string): string[] {
  return product
    .split(/[,;/]+/)
    .map((p) => p.trim().replace(FORM_PREFIX, '').replace(STRENGTH_TAIL, ''))
    .map(dgdaKey)
    .filter((k) => k.length >= 3)
}

export type AlertMatch = { medicineId: string; medicineName: string; alert: Alert }

/** Current medicines whose brand name is the name of a product in an alert. Brand only: a generic is far too broad. */
export function alertMatches(medicines: Medicine[], alerts: Alert[], today: string): AlertMatch[] {
  const out: AlertMatch[] = []
  for (const m of medicines) {
    if (!isActive(m, today)) continue
    const key = dgdaKey(m.name.replace(FORM_PREFIX, '').replace(STRENGTH_TAIL, ''))
    if (key.length < 3) continue
    for (const a of alerts) {
      if (alertNameKeys(a.product).includes(key)) out.push({ medicineId: m.id, medicineName: m.name, alert: a })
    }
  }
  return out
}

/** The batch numbers in an alert ("01G, 01E" -> ["01G", "01E"]). */
export function alertBatches(batches: string | null): string[] {
  return (batches ?? '')
    .split(/[,;]+/)
    .map((b) => b.replace(/^[\s.]+|[\s.]+$/g, '').toUpperCase())
    .filter((b) => /^[A-Z0-9-]{2,20}$/.test(b))
}

/** True when the batch printed on the patient's pack is one the alert lists. */
export function batchListed(batch: string, alert: Pick<Alert, 'batches'>): boolean {
  const b = batch.replace(/\s+/g, '').toUpperCase()
  return b.length >= 2 && alertBatches(alert.batches).includes(b)
}

// ---------- Reading DGDA's public pages (the owner's Update buttons) ----------

const ENTITIES: Record<string, string> = { '&amp;': '&', '&quot;': '"', '&#039;': "'", '&#39;': "'", '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' }

/** HTML to plain text: tags removed, common entities decoded, spaces tidied; "—" (DGDA's "none") becomes null. */
export function plain(html: string | null | undefined, max = 1000): string | null {
  const t = String(html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(amp|quot|#0?39|lt|gt|nbsp);/g, (m) => ENTITIES[m] ?? m)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
  return t && t !== '—' && t !== '-' ? t : null
}

/** Alert ids on DGDA's alerts list page. */
export function parseAlertIds(html: string): number[] {
  return [...new Set([...html.matchAll(/alerts\/view\/(\d+)/g)].map((m) => Number(m[1])))].filter((n) => Number.isInteger(n) && n > 0)
}

function field(html: string, label: string): string | null {
  const escaped = label.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  const m = html.match(new RegExp(`${escaped}:</span>\\s*<span class="data-value">([\\s\\S]*?)</span>`))
  return m ? plain(m[1]) : null
}

/**
 * One alert page. Returns null for entries that are not real alerts: DGDA's public list also carries a few spam
 * entries with no issue date, so only dated DGDA or WHO alerts are kept.
 */
export function parseAlertPage(html: string, id: number): Alert | null {
  const product = field(html, 'Product name')
  const source = field(html, 'Source authority')
  const date = field(html, 'Date issued')
  const dm = date?.match(/^(\d{2})-(\d{2})-(\d{4})$/)
  if (!product || !dm || (source !== 'DGDA' && source !== 'WHO')) return null
  return {
    id,
    product,
    generic: field(html, 'Generic name'),
    manufacturer: field(html, 'Manufacturer'),
    batches: field(html, 'Batch / lot no.'),
    source,
    riskClass: field(html, 'Risk classification'),
    alertType: field(html, 'Alert type') ?? 'Recall',
    issuedOn: `${dm[3]}-${dm[2]}-${dm[1]}`,
    status: field(html, 'Status'),
    reason: field(html, 'Reason / description'),
    action: field(html, 'Action required'),
    url: `https://mpcas.dgdagov.info/alerts/view/${id}`,
  }
}

/** The same alert entered twice on DGDA's list shows once. */
export function uniqueAlerts(alerts: Alert[]): Alert[] {
  const seen = new Set<string>()
  return alerts.filter((a) => {
    const k = `${dgdaKey(a.product)}|${dgdaKey(a.batches)}|${a.issuedOn}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

export type RegisterImportRow = { id: string; dar: string | null; trade: string; generic: string | null; form: string | null; company: string | null; flag: string | null }

/** One page of the national terminology server's DGDA register (its JSON, with verbose=true). Retired products are left out. */
export function parseRegisterPage(json: unknown): RegisterImportRow[] {
  if (!Array.isArray(json)) return []
  return json.flatMap((c: { id?: unknown; retired?: unknown; extras?: Record<string, unknown> }) => {
    const ex = c?.extras ?? {}
    const trade = plain(String(ex.trade_name ?? ''), 120)
    const id = typeof c?.id === 'string' ? c.id.slice(0, 120) : null
    if (!trade || !id || c.retired === true) return []
    const s = (v: unknown, max: number) => plain(typeof v === 'string' ? v : '', max)
    return [{ id, dar: s(ex.dar_number, 40), trade, generic: s(ex.generic_content_raw, 400), form: s(ex.dosage_form, 80), company: s(ex.company, 160), flag: s(ex.dar_quality_flag, 40) }]
  })
}

export const REGISTER_URL = 'https://tr.ocl.dghs.gov.bd/api/orgs/MoHFW/sources/DGDA-Drugs/'
export const REGISTER_PAGE_SIZE = 1000
export const ALERTS_URL = 'https://mpcas.dgdagov.info/alerts/list'
