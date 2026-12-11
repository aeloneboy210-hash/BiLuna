import { ingredientOf } from './compare'

/**
 * Prescription → medicine reminders. The AI reads the prescription into plain fields (what is written, nothing
 * more); this file turns each line into a ready-to-save medicine: dose times from the pattern, tablets per dose,
 * the doctor's words kept as written, the ingredient only from BiLuna's checked brand list or a generic name on
 * the paper, and an end date when the number of days is written. A line the AI was not sure of is not ticked;
 * a line it could not read is left out. The patient checks and taps Save.
 */

export type Clarity = 'clear' | 'unsure' | 'unreadable'
export type RxItem = {
  name: string
  strength: string
  form: string
  pattern: string
  instructions: string
  days: number | null
  genericWritten: string
  clarity: Clarity
  alternative: string
}
export type Rx = { isPrescription: boolean; doctor: string; items: RxItem[] }

/** Signs that part of a name could not be read. */
const GUESSED = /\?|\bunclear\b|অস্পষ্ট|…|\.\.\./i

const s = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

/** Reads the AI's JSON answer (it may be wrapped in text or a code block). Null if there is no usable JSON. */
export function parseRx(text: string): Rx | null {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end < start) return null
  let raw: Record<string, unknown>
  try {
    raw = JSON.parse(text.slice(start, end + 1))
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object') return null
  if (raw.isPrescription !== true) return { isPrescription: false, doctor: '', items: [] }
  const list = Array.isArray(raw.medicines) ? raw.medicines : []
  const items: RxItem[] = list
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .slice(0, 15)
    .map((x) => {
      const d = typeof x.days === 'number' ? x.days : typeof x.days === 'string' ? Number(x.days.replace(/[^\d]/g, '')) : NaN
      const clarity: Clarity = x.clarity === 'clear' || x.clarity === 'unreadable' ? x.clarity : 'unsure'
      return {
        name: s(x.name, 80),
        strength: s(x.strength, 40),
        form: s(x.form, 20),
        pattern: s(x.pattern, 40),
        instructions: s(x.instructions, 120),
        days: Number.isInteger(d) && d > 0 && d <= 365 ? d : null,
        genericWritten: s(x.genericWritten, 80),
        // A line with no name, or with letters the AI could not make out ("Azithr???in"), is unreadable: a name
        // pieced together from a blurred line is a guess, and a guessed medicine must never become a reminder.
        clarity: s(x.name, 80) && !GUESSED.test(s(x.name, 80)) ? clarity : 'unreadable',
        alternative: s(x.alternative, 80),
      }
    })
  return { isPrescription: true, doctor: s(raw.doctor, 80), items }
}

const BN_DIGITS: Record<string, string> = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' }
const SLOTS: Record<number, string[]> = {
  1: ['08:00'],
  2: ['08:00', '21:00'],
  3: ['08:00', '14:00', '21:00'],
  4: ['08:00', '12:00', '17:00', '22:00'],
}

export type Schedule = { times: string[]; unitsPerDose: number | null; asNeeded: boolean; mixed: boolean }

const amount = (part: string): number | null => {
  const p = part.trim()
  if (p === '½' || p === '1/2') return 0.5
  if (p === '1½' || p === '1 1/2') return 1.5
  const n = Number(p)
  return Number.isFinite(n) && n >= 0 && n <= 10 ? n : null
}

/**
 * A dose pattern as doctors in Bangladesh write it, into times of day: "1+0+1" morning and night, "0+1+0" midday,
 * four parts for four times a day; OD/BD/TDS/QDS, HS (bedtime); SOS/PRN (only when needed, so no fixed times).
 */
export function patternToSchedule(pattern: string): Schedule {
  const p = pattern.replace(/[০-৯]/g, (d) => BN_DIGITS[d]).toLowerCase().trim()
  const none: Schedule = { times: [], unitsPerDose: null, asNeeded: false, mixed: false }
  if (/\b(sos|prn)\b|as needed|when needed|if needed|প্রয়োজনে|দরকার হলে|ব্যথা হলে|জ্বর হলে/.test(p)) return { ...none, asNeeded: true }

  const parts = p.match(/^([\d½/.]+(?:\s*[+\-–]\s*[\d½/.]+){2,3})/)
  if (parts) {
    const amounts = parts[1].split(/\s*[+\-–]\s*/).map(amount)
    if (amounts.some((a) => a === null)) return none
    const nums = amounts as number[]
    const slots =
      nums.length === 3 ? ['08:00', '14:00', '21:00'] : ['08:00', '12:00', '17:00', '22:00']
    const times = slots.filter((_, i) => nums[i] > 0)
    const given = nums.filter((n) => n > 0)
    if (!given.length) return none
    const same = given.every((n) => n === given[0])
    return { times, unitsPerDose: same ? given[0] : null, asNeeded: false, mixed: !same }
  }
  if (/\b(od|qd|once (a )?daily|once a day)\b|দিনে ১ বার|দিনে একবার/.test(p)) return { ...none, times: SLOTS[1] }
  if (/\b(bd|bid|twice (a )?daily|twice a day)\b|দিনে ২ বার|দিনে দুইবার/.test(p)) return { ...none, times: SLOTS[2] }
  if (/\b(tds|tid|thrice daily|three times)\b|দিনে ৩ বার|দিনে তিনবার/.test(p)) return { ...none, times: SLOTS[3] }
  if (/\b(qds|qid|four times)\b|দিনে ৪ বার/.test(p)) return { ...none, times: SLOTS[4] }
  if (/\b(hs|at bedtime|bedtime)\b|ঘুমানোর আগে/.test(p)) return { ...none, times: ['22:00'] }
  if (/\b(at night|night|nocte)\b|রাতে/.test(p)) return { ...none, times: ['21:00'] }
  if (/\b(mane|in the morning|morning)\b|সকালে/.test(p)) return { ...none, times: ['08:00'] }
  return none
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export type DraftCheck = 'unsureName' | 'unknownName' | 'asNeeded' | 'mixedDose' | 'noTimes'

export type Draft = {
  key: string
  include: boolean
  name: string
  alternative: string
  ingredient: string
  ingredientFromBrand: boolean
  strength: string
  instructions: string
  times: string[]
  unitsPerDose: number
  prescribedBy: string
  /** The course ends here (the medicine moves to history that day), or null when no days are written. */
  endsOn: string | null
  checks: DraftCheck[]
}

/** Every readable line as a medicine ready to save. Unreadable lines are left out (the page says how many). */
export function toDrafts(rx: Rx, today: string): Draft[] {
  return rx.items
    .filter((i) => i.clarity !== 'unreadable')
    .map((i, n) => {
      const schedule = patternToSchedule(i.pattern || i.instructions)
      const known = ingredientOf(i.name, i.genericWritten)
      const checks: DraftCheck[] = []
      if (i.clarity === 'unsure') checks.push('unsureName')
      if (known.from === 'unknown') checks.push('unknownName')
      if (schedule.asNeeded) checks.push('asNeeded')
      else if (schedule.mixed) checks.push('mixedDose')
      else if (!schedule.times.length) checks.push('noTimes')
      const written = [i.form, i.pattern, i.instructions, i.days ? `${i.days} days` : ''].filter(Boolean).join(' · ')
      return {
        key: `rx-${n}`,
        include: i.clarity === 'clear' && !schedule.mixed,
        name: i.name,
        alternative: i.alternative,
        ingredient: known.ingredients.join(' + '),
        ingredientFromBrand: known.from === 'brand',
        strength: i.strength,
        instructions: written.slice(0, 300),
        times: schedule.times,
        unitsPerDose: schedule.unitsPerDose ?? 1,
        prescribedBy: rx.doctor,
        endsOn: i.days ? addDays(today, i.days) : null,
        checks,
      }
    })
}

/** A reply that read a prescription: does it have the ✅ ⚠️ ❓ medicine lines BiLuna writes for each medicine? */
export const readsPrescription = (body: string) =>
  body.split('\n').filter((l) => /^\s*(?:[-*•]\s*)?(?:[\d০-৯]+[.)]\s*)?(?:\*\*)?(?:✅|⚠️?|❓)/u.test(l)).length > 0
