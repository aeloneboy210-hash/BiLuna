/** What each part of BiLuna did for one answer: written by the coordinator, shown as "How BiLuna answered". */
export type StepId =
  | 'emergency'
  | 'language'
  | 'knowledge'
  | 'profile'
  | 'file'
  | 'translate'
  | 'body'
  | 'simple'
  | 'reply'
  | 'safety'
  | 'conflicts'
  | 'sources'

export type Step = { id: StepId; detail?: string }
export type Trace = Step[]

/** Under an answer: [[trace: emergency, language:bn, knowledge:2, …]], shown as "How BiLuna answered". */
const TAG = /\[\[\s*trace\s*:([^\]]*)\]\]/gi
const STEP_IDS = new Set<StepId>([
  'emergency',
  'language',
  'knowledge',
  'profile',
  'file',
  'translate',
  'body',
  'simple',
  'reply',
  'safety',
  'conflicts',
  'sources',
])

export const traceTag = (trace: Trace) =>
  `[[trace: ${trace.map((s) => (s.detail ? `${s.id}:${s.detail.replace(/[,\]:]/g, ' ')}` : s.id)).join(', ')}]]`

export function extractTrace(text: string): { text: string; trace: Trace } {
  let trace: Trace = []
  const clean = text.replace(TAG, (_, list: string) => {
    if (!trace.length) {
      trace = list
        .split(',')
        .map((part) => {
          const [id, ...rest] = part.trim().split(':')
          return {
            id: id as StepId,
            detail: rest.join(':').trim() || undefined,
          }
        })
        .filter((s) => STEP_IDS.has(s.id))
        .map((s) => (s.detail ? s : { id: s.id }))
    }
    return ''
  })
  return { text: clean.replace(/\n{3,}/g, '\n\n').trim(), trace }
}

/**
 * "How BiLuna answered" is shown only under replies that explain a sickness, a medicine, a report or a
 * prescription: those end with a confidence line, or come from a file. Not under greetings, small talk,
 * follow-up questions or the emergency card (owner's decision, 1 Dec).
 */
export const showsHow = (trace: Trace, hasConfidence: boolean) =>
  trace.length > 0 && (hasConfidence || trace.some((s) => s.id === 'file'))
