import type { Lang } from '@/lib/i18n/lang'
import type { CardId } from '@/lib/knowledge/catalog'
import { findCards, type FoundCard } from '@/lib/knowledge/find'
import { POINT_MARK } from '@/lib/body/chat-body'
import { detectDanger, type DangerKind } from './danger'
import { asksForLanguage } from './lang-detect'
import { isRude } from './rude'
import type { StepId } from './trace'

export type { Step, StepId, Trace } from './trace'

/**
 * BiLuna's central coordinator. For every patient message it decides which parts of BiLuna take part and in
 * what order (the plan), and it keeps a record of what each part did (the trace). The parts:
 *
 *  emergency  the fixed danger-word check, always first, apart from the AI
 *  language   which language to answer in, and a switch ("amk banglai bolo")
 *  knowledge  the guideline cards (WHO, UNICEF, NHS, CDC) for what the patient is talking about
 *  profile    the patient's health profile, only with their consent
 *  file       reading an uploaded report or prescription
 *  translate  translating that document (a multi-step task: read, then translate, then explain)
 *  body       the 3D body: the place the patient pointed at, or the organ the answer is about
 *  simple     simple words, for patients who chose the accessibility mode
 *  reply      the AI writing one answer from all of the above
 *  safety     the safety check: no diagnosis, no dose, the confidence line
 *  conflicts  clashes with the profile or the guidelines, fixed before the patient sees the answer
 *  sources    checking the answer against the guideline cards it was given
 *
 * Everything ends in one answer, never several. The trace is shown under the answer as "How BiLuna answered".
 */
export type Plan = {
  latest: string
  danger: DangerKind | null
  cards: FoundCard[]
  cardIds: CardId[]
  /** BiLuna has replied before in this chat. */
  later: boolean
  /** The patient asked for the same help in another language. */
  switched: boolean
  rude: boolean
  file: boolean
  /** The document should be translated into this language. */
  translate: Lang | null
  /** The patient pointed at the 3D body. */
  point: boolean
  profile: boolean
  simple: boolean
  steps: StepId[]
}

const TRANSLATE = /translat|অনুবাদ|\bonubad|\banubad|\boubad/i
const INTO_BN = /bangla|bengali|বাংলা|banglay|banglai/i
const INTO_EN = /english|ইংরেজি|ইংলিশ|engraji|ingreji/i

/** "Translate this into Bangla" / "বাংলায় অনুবাদ করুন": the language a document should be translated into. */
export function translateTarget(text: string): Lang | null {
  if (!TRANSLATE.test(text)) return null
  const bn = INTO_BN.test(text)
  const en = INTO_EN.test(text)
  if (bn && !en) return 'bn'
  if (en && !bn) return 'en'
  // "অনুবাদ করুন" alone: into the other language from the words used to ask.
  return /[ঀ-৿]/.test(text) ? 'bn' : 'en'
}

type ChatTurn = { author: 'patient' | 'biluna'; body: string }

export function planTurn(input: {
  history: ChatTurn[]
  lang: Lang
  profile: string | null
  file: boolean
  simple?: boolean
}): Plan {
  const patient = input.history.filter((m) => m.author === 'patient').map((m) => m.body)
  const latest = patient.at(-1) ?? ''
  const later = input.history.some((m) => m.author === 'biluna')
  const danger = detectDanger(latest)
  const cards = findCards(patient)
  const translate = translateTarget(latest)
  const plan: Plan = {
    latest,
    danger,
    cards,
    cardIds: cards.map((c) => c.id),
    later,
    switched: later && asksForLanguage(latest) === input.lang,
    rude: isRude(latest) && !danger,
    file: input.file,
    translate: input.file || translate ? translate : null,
    point: latest.trimStart().startsWith(POINT_MARK),
    profile: Boolean(input.profile),
    simple: Boolean(input.simple),
    steps: [],
  }
  const steps: StepId[] = ['emergency', 'language']
  if (cards.length) steps.push('knowledge')
  if (plan.profile) steps.push('profile')
  if (plan.file) steps.push('file')
  if (plan.translate && plan.file) steps.push('translate')
  if (plan.point) steps.push('body')
  if (plan.simple) steps.push('simple')
  steps.push('reply', 'safety', 'conflicts')
  if (cards.length) steps.push('sources')
  plan.steps = steps
  return plan
}

/** The extra task notes the plan adds to BiLuna's instructions. */
export function planNotes(plan: Plan, lang: Lang): string {
  const notes: string[] = []
  const name = (l: Lang) => (l === 'bn' ? 'Bangla' : 'English')
  if (plan.switched) {
    notes.push(
      `The patient just asked you to speak ${name(lang)}. Do not greet them and do not start over. Give your previous reply again, all of it, in ${name(lang)}: the same content, the same question and the same tap-to-answer options, translated. Then stop.`,
    )
  }
  if (plan.translate && plan.file) {
    const to = name(plan.translate)
    const bn = plan.translate === 'bn'
    notes.push(`Task: translate the attached document into ${to}, then explain it. Do it in this order, in ${to}:
1. One line saying what the document is (a lab report, a prescription, a letter, or not a medical document).
2. A line "${bn ? 'অনুবাদ:' : 'Translation:'}" and then the document line by line, in the same order, each line as a list item starting with "- ". Translate every word into ${to}: test names, labels, comments, advice and instructions. Only these stay exactly as printed: numbers, units, reference ranges, dates, short codes (such as Hb, WBC, NS1, ESR) and medicine brand names. ${
      bn
        ? 'For example "Haemoglobin 11.2 g/dL (12.0 - 15.5)" becomes "- হিমোগ্লোবিন (Haemoglobin): 11.2 g/dL (স্বাভাবিক সীমা 12.0 - 15.5)", and "Take after meals" becomes "- খাবারের পরে খাবেন".'
        : 'For example "খাবারের পরে" becomes "- after meals".'
    } Write "${bn ? 'অস্পষ্ট' : 'unclear'}" for anything you cannot read. Never guess and never add anything that is not on the page. No ✅ or ❓ marks in this list; only ⚠️ in front of a medicine name you are not sure you read right.
3. A line "${bn ? 'সহজ কথায়:' : 'In plain words:'}" and two to four short lines on what it says, with "may" for what it could mean, never a diagnosis. Say what a medicine is for only when you are sure which medicine it is (Monas is montelukast, for asthma and allergy); otherwise say to ask the pharmacist. For each result outside its printed range, say plainly whether it is above or below the range (it is, not "may be"). If any result is far outside its range or is a warning sign (for example a positive dengue test, low platelets, very low haemoglobin, very high sugar), say clearly to see a doctor today, and name the danger signs that mean going to a hospital at once.
4. The confidence line.`)
  } else if (plan.translate) {
    notes.push(
      `The patient asked for a translation, but no file is attached to this message. If they mean something already in this chat (such as your last reply), translate it into ${name(plan.translate)}. If they mean a report or prescription they sent earlier, say kindly that BiLuna does not keep files, and ask them to attach it again and tap the translate button. That reply is not a health answer: start it with "[SMALL_TALK]" and add no confidence line.`,
    )
  }
  if (plan.simple) {
    notes.push(
      'The patient chose "simple words". Use very short sentences (under 12 words), everyday words only, no medical terms unless you explain them at once, and at most 5 short lines plus the confidence line.',
    )
  }
  return notes.length ? `\n\n${notes.join('\n\n')}` : ''
}
