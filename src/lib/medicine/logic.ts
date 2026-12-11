/**
 * BiLuna Medicine: the rules behind the Medicine page. Pure functions, no database, so they are easy to test.
 * Doses are what the person reports. BiLuna never changes a dose, never confirms a medicine is genuine, and
 * presents every finding as something to check with a doctor or pharmacist.
 */

export type DoseStatus = 'taken' | 'missed' | 'skipped' | 'later'
export const DOSE_STATUSES: readonly DoseStatus[] = ['taken', 'missed', 'skipped', 'later']

export type Medicine = {
  id: string
  name: string
  ingredient: string
  strength: string
  instructions: string
  times: string[]
  unitsPerDose: number
  quantity: number | null
  quantityAt: string | null
  prescribedBy: string
  startedOn: string
  stoppedOn: string | null
}

export type DoseLog = { medicineId: string; day: string; slot: string; status: DoseStatus; /** Recorded by a family helper, not the patient. */ byHelper?: boolean }

export type MedicineInput = Omit<Medicine, 'id' | 'quantityAt' | 'stoppedOn' | 'startedOn'>

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
type FormLike = { get: (key: string) => unknown; getAll: (key: string) => unknown[] }

/** Reads the add/edit form. Mirrors the database's checks so a bad value gets a clear message. */
export function parseMedicineForm(form: FormLike): { ok: true; medicine: MedicineInput } | { ok: false } {
  const text = (key: string, max: number): string | null => {
    const v = form.get(key)
    const s = typeof v === 'string' ? v.trim() : ''
    return s.length > max ? null : s
  }
  const name = text('name', 80)
  const ingredient = text('ingredient', 80)
  const strength = text('strength', 40)
  const instructions = text('instructions', 300)
  const prescribedBy = text('prescribedBy', 80)
  if (!name || ingredient === null || strength === null || instructions === null || prescribedBy === null) return { ok: false }

  const raw = form.getAll('times').filter((t): t is string => typeof t === 'string' && t.trim() !== '').map((t) => t.trim())
  if (raw.some((t) => !TIME.test(t))) return { ok: false }
  const times = [...new Set(raw)].sort()
  if (times.length > 6) return { ok: false }

  const unitsText = text('unitsPerDose', 10) || '1'
  const unitsPerDose = Number(unitsText)
  if (!Number.isFinite(unitsPerDose) || unitsPerDose <= 0 || unitsPerDose > 50) return { ok: false }

  const qText = text('quantity', 10)
  let quantity: number | null = null
  if (qText) {
    quantity = Number(qText)
    if (!Number.isFinite(quantity) || quantity < 0 || quantity > 10000) return { ok: false }
  }

  return { ok: true, medicine: { name, ingredient, strength, instructions, times, unitsPerDose, quantity, prescribedBy } }
}

/** Today's date in Bangladesh, as YYYY-MM-DD. */
export function dhakaDay(now: Date = new Date()): string {
  return new Date(now.getTime() + 6 * 3600_000).toISOString().slice(0, 10)
}

/** The date `n` days before a YYYY-MM-DD day. */
export function dayBefore(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - n)
  return d.toISOString().slice(0, 10)
}

export function isActive(m: Pick<Medicine, 'startedOn' | 'stoppedOn'>, day: string): boolean {
  return m.startedOn <= day && (m.stoppedOn === null || m.stoppedOn > day)
}

export type ScheduleRow = {
  medicineId: string
  name: string
  strength: string
  instructions: string
  slot: string
  status: DoseStatus | null
  /** The dose was recorded by a family helper. */
  byHelper?: boolean
}

/** Every dose of every active medicine on one day, in time order, with what the person recorded. */
export function scheduleForDay(medicines: Medicine[], logs: DoseLog[], day: string): ScheduleRow[] {
  const recorded = new Map(logs.filter((l) => l.day === day).map((l) => [`${l.medicineId}|${l.slot}`, l]))
  return medicines
    .filter((m) => isActive(m, day))
    .flatMap((m) =>
      m.times.map((slot) => ({
        medicineId: m.id,
        name: m.name,
        strength: m.strength,
        instructions: m.instructions,
        slot,
        status: recorded.get(`${m.id}|${slot}`)?.status ?? null,
        ...(recorded.get(`${m.id}|${slot}`)?.byHelper ? { byHelper: true } : {}),
      })),
    )
    .sort((a, b) => a.slot.localeCompare(b.slot) || a.name.localeCompare(b.name))
}

export type Supply = { remaining: number; daysLeft: number | null; low: boolean }

/**
 * An estimate, not a count: the quantity the person entered, less the doses they marked taken since then.
 * Null when no quantity was entered.
 */
export function supplyEstimate(m: Medicine, logs: DoseLog[]): Supply | null {
  if (m.quantity === null) return null
  const since = m.quantityAt ? Date.parse(m.quantityAt) : 0
  const taken = logs.filter(
    (l) => l.medicineId === m.id && l.status === 'taken' && Date.parse(`${l.day}T${l.slot}:00+06:00`) > since,
  ).length
  const remaining = Math.max(0, Math.round((m.quantity - taken * m.unitsPerDose) * 100) / 100)
  if (m.times.length === 0) return { remaining, daysLeft: null, low: false }
  const daysLeft = Math.floor(remaining / (m.unitsPerDose * m.times.length))
  return { remaining, daysLeft, low: daysLeft <= 3 }
}

export type Adherence = { taken: number; missed: number; skipped: number; later: number; percent: number | null }

/** Counts of what the person recorded, and the share marked taken out of taken, missed and skipped. */
export function adherence(logs: DoseLog[]): Adherence {
  const a = { taken: 0, missed: 0, skipped: 0, later: 0 }
  for (const l of logs) a[l.status] += 1
  // "Later" is still open, so it does not count for or against.
  const total = a.taken + a.missed + a.skipped
  return { ...a, percent: total ? Math.round((a.taken / total) * 100) : null }
}

export type Finding =
  | { kind: 'duplicate'; ingredient: string; medicines: string[] }
  | { kind: 'sameGroup'; group: MedicineGroup; medicines: string[] }
  | { kind: 'allergy'; allergy: string; medicines: string[] }
  | { kind: 'allergyGroup'; allergy: string; group: MedicineGroup; medicines: string[] }

/**
 * Medicine groups for two checks: two different medicines from one group (often one too many), and an allergy to
 * one medicine or a whole group (others in the group can cause the same reaction). Matched on the active
 * ingredient's English generic name. A short, well-known list, not a full drug database.
 */
export const MEDICINE_GROUPS = {
  penicillins: { member: /cillin\b|penicillin/, allergyWords: ['penicillin'] },
  cephalosporins: { member: /^(cef|ceph)/, allergyWords: ['cephalosporin'] },
  sulfonamides: { member: /sulfa(?!te)|sulpha(?!te)|co-?trimoxazole/, allergyWords: ['sulfa', 'sulpha', 'sulfonamide', 'sulphonamide'] },
  quinolones: { member: /floxacin\b/, allergyWords: ['quinolone'] },
  macrolides: { member: /thromycin\b/, allergyWords: ['macrolide'] },
  tetracyclines: { member: /cycline\b/, allergyWords: [] },
  nsaids: {
    member: /^(aspirin|acetylsalicylic acid|ibuprofen|naproxen|diclofenac|aceclofenac|ketorolac|mefenamic acid|indomethacin|etoricoxib|celecoxib|piroxicam|meloxicam|ketoprofen|flurbiprofen|nimesulide|dexketoprofen)\b/,
    allergyWords: ['nsaid'],
  },
  ppis: { member: /prazole\b/, allergyWords: [] },
  h2blockers: { member: /^(ranitidine|famotidine|cimetidine|nizatidine)\b/, allergyWords: [] },
  antihistamines: {
    member: /^(cetirizine|levocetirizine|loratadine|desloratadine|fexofenadine|rupatadine|bilastine|chlorpheniramine|chlorphenamine|promethazine|diphenhydramine|ketotifen|cyclizine)\b/,
    allergyWords: [],
  },
  statins: { member: /^(?!ny)\w*statin\b/, allergyWords: [] },
  arbs: { member: /sartan\b/, allergyWords: [] },
  aceInhibitors: { member: /pril\b/, allergyWords: [] },
  betaBlockers: { member: /olol\b|carvedilol|labetalol/, allergyWords: [] },
  benzodiazepines: { member: /azepam\b|azolam\b|chlordiazepoxide/, allergyWords: [] },
  ssris: { member: /^(fluoxetine|sertraline|escitalopram|citalopram|paroxetine|fluvoxamine)\b/, allergyWords: [] },
  sulfonylureas: { member: /^(gliclazide|glimepiride|glibenclamide|glipizide)\b/, allergyWords: [] },
  opioids: { member: /^(tramadol|codeine|morphine|pethidine|fentanyl|methadone|buprenorphine|tapentadol|oxycodone)\b/, allergyWords: ['opioid'] },
} as const
export type MedicineGroup = keyof typeof MEDICINE_GROUPS

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

/** Active ingredients of a medicine, split for combinations like "Paracetamol + Caffeine". */
function ingredientsOf(m: Medicine): string[] {
  return m.ingredient.split(/[+,/&]|\band\b/i).map(norm).filter((s) => s.length >= 3)
}

const groupsOf = (ingredient: string): MedicineGroup[] =>
  (Object.keys(MEDICINE_GROUPS) as MedicineGroup[]).filter((g) => MEDICINE_GROUPS[g].member.test(ingredient))

const unique = <T,>(xs: T[]) => [...new Set(xs)]

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/**
 * An allergy word matches a medicine when it starts a word of the name or ingredient, and either ends there or is
 * long enough to be a medicine name (so "dog" never matches clopidogrel, nor "sulfa" zinc sulfate). Works for Bangla.
 */
function allergyMatches(allergy: string, text: string): boolean {
  const start = `(?:^|[^\\p{L}\\p{M}])${escape(allergy)}`
  return new RegExp(`${start}(?![\\p{L}\\p{M}])`, 'u').test(norm(text)) || (allergy.length >= 6 && new RegExp(start, 'u').test(norm(text)))
}

/**
 * Possible concerns to raise with a doctor or pharmacist: the same active ingredient in two medicines, two
 * medicines from one group, and medicines that match an allergy in the health profile, directly or through
 * their group. Only current medicines.
 */
export function safetyFindings(medicines: Medicine[], allergies: string | null, day: string = dhakaDay()): Finding[] {
  const current = medicines.filter((m) => m.stoppedOn === null || m.stoppedOn > day)
  const findings: Finding[] = []

  const byIngredient = new Map<string, string[]>()
  const byGroup = new Map<MedicineGroup, { ingredient: string; name: string }[]>()
  for (const m of current) {
    for (const ing of new Set(ingredientsOf(m))) {
      byIngredient.set(ing, [...(byIngredient.get(ing) ?? []), m.name])
      for (const g of groupsOf(ing)) byGroup.set(g, [...(byGroup.get(g) ?? []), { ingredient: ing, name: m.name }])
    }
  }
  for (const [ingredient, names] of byIngredient) {
    if (names.length > 1) findings.push({ kind: 'duplicate', ingredient, medicines: names })
  }
  for (const [group, items] of byGroup) {
    if (unique(items.map((i) => i.ingredient)).length > 1) findings.push({ kind: 'sameGroup', group, medicines: unique(items.map((i) => i.name)) })
  }

  const terms = (allergies ?? '').split(/[,;/\n]|\band\b/i).map(norm).filter((s) => s.length >= 3)
  for (const allergy of new Set(terms)) {
    const direct = current.filter((m) => allergyMatches(allergy, `${m.name} ${m.ingredient}`)).map((m) => m.name)
    if (direct.length) findings.push({ kind: 'allergy', allergy, medicines: direct })
    // The groups this allergy points to: by a group word ("penicillin", "sulfa"), or by being a member itself.
    const groups = (Object.keys(MEDICINE_GROUPS) as MedicineGroup[]).filter(
      (g) => MEDICINE_GROUPS[g].allergyWords.some((w) => allergy.includes(w)) || MEDICINE_GROUPS[g].member.test(allergy),
    )
    for (const group of groups) {
      const related = unique((byGroup.get(group) ?? []).map((i) => i.name)).filter((n) => !direct.includes(n))
      if (related.length) findings.push({ kind: 'allergyGroup', allergy, group, medicines: related })
    }
  }
  return findings
}

/** The blueprint's four authenticity phrases. 'verified' needs an official database, which BiLuna cannot reach. */
export type AuthStatus = 'verified' | 'matched' | 'unavailable' | 'suspicious'
export const PACK_CONCERNS = ['seal', 'spelling', 'print', 'price', 'look'] as const
export type PackConcern = (typeof PACK_CONCERNS)[number]
export type AuthNote = 'expired' | 'noRegNo' | 'noBatch' | 'noExpiry'

export type AuthInput = { regNo: string; batch: string; expiry: string; concerns: string[] }

/**
 * What BiLuna can honestly say about a pack from the details the person typed. With no official database
 * connected, the best result is "verification unavailable". An expired pack or a packaging worry is
 * "potentially suspicious". A data match would never prove a medicine is genuine anyway.
 */
export function authenticityCheck(input: AuthInput, today: string): { status: AuthStatus; notes: AuthNote[] } {
  const notes: AuthNote[] = []
  const expiry = input.expiry.trim()
  const expired = /^\d{4}-\d{2}$/.test(expiry) && expiry < today.slice(0, 7)
  if (expired) notes.push('expired')
  if (!input.regNo.trim()) notes.push('noRegNo')
  if (!input.batch.trim()) notes.push('noBatch')
  if (!expiry) notes.push('noExpiry')
  const worried = input.concerns.some((c) => (PACK_CONCERNS as readonly string[]).includes(c))
  return { status: expired || worried ? 'suspicious' : 'unavailable', notes }
}

/** The time now in Bangladesh, as HH:MM. */
export function dhakaTime(now: Date = new Date()): string {
  return new Date(now.getTime() + 6 * 3600_000).toISOString().slice(11, 16)
}

/** The reminder: the next unrecorded dose from now on, else the earliest one still open or put off for later. */
export function nextDose(schedule: ScheduleRow[], nowHm: string): ScheduleRow | null {
  return (
    schedule.find((r) => r.status === null && r.slot >= nowHm) ??
    schedule.find((r) => r.status === null || r.status === 'later') ??
    null
  )
}
