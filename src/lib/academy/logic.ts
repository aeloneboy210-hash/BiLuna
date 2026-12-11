import type { Lang } from '@/lib/i18n/lang'
import type { Paper, WikiPage } from './sources'

/** BiLuna Academy: what the AI is asked, and checks on what it gives back. Pure, so it can be tested. */

export const LEVELS = ['simple', 'medium', 'advanced'] as const
export type Level = (typeof LEVELS)[number]
export const parseLevel = (v: unknown): Level => (LEVELS as readonly string[]).includes(String(v)) ? (v as Level) : 'medium'

export const KINDS = ['established', 'theory', 'debated', 'speculation'] as const
export type KnowledgeKind = (typeof KINDS)[number]

export type ExplorePart = { text: string; kind: KnowledgeKind; sources: number[] }
export type Explore = { title: string; parts: ExplorePart[]; related: string[]; next: string[]; connections: string[] }
export type PaperExplain = { summary: string; question: string; method: string; findings: string; limits: string; terms: { term: string; meaning: string }[] }
export type Idea = { text: string; why: string; papers: number[] }
export type Ideas = { questions: Idea[]; gaps: Idea[]; conflicts: Idea[] }
export type Lesson = {
  title: string
  steps: { heading: string; text: string }[]
  simple: string
  precise: string
  example: string
  check: { question: string; answer: string; hint: string } | null
  mistakes: string[]
  related: string[]
}
export type AnswerCheck = { verdict: 'right' | 'partly' | 'notYet'; feedback: string }

const LEVEL_TEXT: Record<Level, string> = {
  simple: 'Simple: for a curious 12-year-old. Short sentences, everyday words, everyday examples. Explain any unavoidable term.',
  medium: 'Medium: for a high-school or first-year university student. Use the correct terms and explain each one briefly.',
  advanced: 'Advanced: for a university student. Technical and precise; mechanisms, assumptions and limits. Still explain rare terms.',
}

function langRule(lang: Lang) {
  return lang === 'bn'
    ? 'Write every text value in clear, everyday Bangla (বাংলা script). Keep a scientific or technical name in English in brackets after the Bangla word when it helps, e.g. সালোকসংশ্লেষণ (photosynthesis). Address the reader politely as আপনি, never তুমি or তুই.'
    : 'Write every text value in clear, plain English.'
}

/** Rules every Academy request carries, whatever it asks. */
export function sharedRules(lang: Lang): string {
  return `You are BiLuna Academy, a learning and research companion for students and curious people in Bangladesh.
${langRule(lang)}
Rules:
- Never write a web link, an email address, a paper or book title you were not given, an author's name, a journal name or a citation. BiLuna shows real sources separately; anything you invent would mislead.
- Be honest about certainty. Say clearly when something is a theory, still debated or speculation. Never present a guess as fact. If you do not know, say so.
- Health topics: teach as a textbook would. Never diagnose anyone, never give personal medical advice and never give medicine doses. For a personal health worry, suggest BiLuna Health or a doctor.
- You help people learn and think for themselves. Never write an assignment, essay, report, thesis or exam answer for someone to hand in as their own.
- Reply with one JSON object only, exactly in the shape asked. No text before or after it.`
}

export function exploreRequest(topic: string, level: Level, lang: Lang, pages: WikiPage[], context: string | null) {
  const extracts = pages.length
    ? pages.map((p, i) => `[${i + 1}] ${p.title} (Wikipedia): ${p.extract}`).join('\n')
    : '(No encyclopedia pages were found for this topic.)'
  return {
    system: `${sharedRules(lang)}
Task: help someone explore a topic out of curiosity. ${LEVEL_TEXT[level]}
Encyclopedia extracts are given, numbered. Base factual statements on them where they cover the point, and list their numbers in "sources". A part they do not cover gets "sources": [].
Shape:
{"title": "the topic's name, short",
 "parts": [{"text": "one short paragraph", "kind": "established" | "theory" | "debated" | "speculation", "sources": [1]}],
 "related": ["up to 5 related topics worth exploring next, a few words each"],
 "next": ["up to 3 follow-up questions the person might ask"],
 "connections": ["up to 2 sentences, each linking this topic to a different field"]}
Use 3 to 6 parts. "established" only for well-established knowledge; "theory" for an accepted model or theory; "debated" where experts disagree; "speculation" for ideas without good evidence. Do not overwhelm: keep it short.`,
    user: `${context ? `They were exploring "${context}" and now ask: ` : 'Topic: '}${topic}\n\nEncyclopedia extracts:\n${extracts}`,
  }
}

export function paperRequest(paper: Paper, level: Level, lang: Lang) {
  return {
    system: `${sharedRules(lang)}
Task: explain one research paper using ONLY its abstract, which is given. ${LEVEL_TEXT[level]}
If the abstract does not say something, leave that field as an empty string. Do not add findings, numbers or details that are not in the abstract.
Shape:
{"summary": "2 to 4 sentences",
 "question": "what the study asked",
 "method": "how it was done",
 "findings": "what it found",
 "limits": "what a reader should be careful about, or what the abstract does not tell",
 "terms": [{"term": "a hard word from the abstract", "meaning": "what it means, simply"}]}
At most 6 terms.`,
    user: `Title: ${paper.title}\nYear: ${paper.year ?? 'unknown'}\nAbstract: ${paper.abstract ?? ''}`,
  }
}

export function ideasRequest(topic: string, papers: Paper[], lang: Lang) {
  const list = papers
    .map((p, i) => `[${i + 1}] ${p.title} (${p.year ?? 'year unknown'}). ${(p.abstract ?? 'No abstract.').slice(0, 600)}`)
    .join('\n')
  return {
    system: `${sharedRules(lang)}
Task: help a student start research on a topic. You are given numbered search results (title, year, start of the abstract). Use only these; they are a small sample, not the whole field.
Shape:
{"questions": [{"text": "a research question a student could study", "why": "one sentence", "papers": [1, 2]}],
 "gaps": [{"text": "something these results leave open", "why": "one sentence", "papers": [3]}],
 "conflicts": [{"text": "where these results seem to disagree", "why": "one sentence", "papers": [1, 4]}]}
Up to 4 questions, 3 gaps and 2 conflicts. "papers" lists the numbers of the results each point rests on. If results do not disagree, give an empty "conflicts" list. Do not invent studies.`,
    user: `Topic: ${topic}\n\nSearch results:\n${list}`,
  }
}

export function lessonRequest(concept: string, level: Level, lang: Lang) {
  return {
    system: `${sharedRules(lang)}
Task: teach one concept step by step. ${LEVEL_TEXT[level]}
Shape:
{"title": "the concept's name",
 "steps": [{"heading": "a few words", "text": "one short paragraph"}],
 "simple": "a simplified version in 2 or 3 sentences",
 "precise": "the technically precise version in 2 to 4 sentences",
 "example": "one everyday example, from life in Bangladesh when it fits naturally",
 "check": {"question": "one question that makes the learner think, not just repeat", "answer": "a good answer", "hint": "a small hint"},
 "mistakes": ["up to 3 common misunderstandings, each with its correction"],
 "related": ["up to 4 related concepts"]}
Use 3 to 6 steps.`,
    user: `Concept: ${concept}`,
  }
}

export function checkRequest(concept: string, question: string, answer: string, attempt: string, lang: Lang) {
  return {
    system: `${sharedRules(lang)}
Task: a learner answered a practice question about "${concept}". Compare their answer with the good answer. Be kind and specific: say what they got right, then correct any misunderstanding. Encourage them to think, not just to read your answer.
Shape: {"verdict": "right" | "partly" | "notYet", "feedback": "2 to 4 sentences"}`,
    user: `Question: ${question}\nGood answer: ${answer}\nLearner's answer: ${attempt}`,
  }
}

/** The first {...} in a reply, parsed; null if there is none or it does not parse. */
export function readJson(text: string): Record<string, unknown> | null {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const v = JSON.parse(text.slice(start, end + 1))
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[\w.-]+\.(?:com|org|net|edu|gov|bd|io|info)(?:\/\S*)?\b|\b10\.\d{4,9}\/\S+/gi

/** AI text with any web address or DOI removed (the AI may not give links), tidied, and cut to size. */
export function aiText(v: unknown, max = 1500): string {
  if (typeof v !== 'string') return ''
  return v.replace(LINK, '').replace(/\(\s*\)|\[\s*\]/g, '').replace(/[ \t]+/g, ' ').replace(/ +([.,;:])/g, '$1').trim().slice(0, max)
}

const list = (v: unknown, max: number, len = 200): string[] =>
  (Array.isArray(v) ? v : [])
    .map((x) => aiText(x, len))
    .filter(Boolean)
    .slice(0, max)

const refs = (v: unknown, count: number): number[] =>
  [...new Set((Array.isArray(v) ? v : []).filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= count))].sort((a, b) => a - b)

export function parseExplore(text: string, sourceCount: number): Explore | null {
  const j = readJson(text)
  if (!j) return null
  const parts = (Array.isArray(j.parts) ? j.parts : [])
    .map((p) => p as Record<string, unknown>)
    .map((p) => ({
      text: aiText(p?.text, 1200),
      kind: (KINDS as readonly string[]).includes(String(p?.kind)) ? (p.kind as KnowledgeKind) : 'speculation',
      sources: refs(p?.sources, sourceCount),
    }))
    .filter((p) => p.text)
    .slice(0, 8)
  if (parts.length === 0) return null
  return {
    title: aiText(j.title, 120),
    parts,
    related: list(j.related, 5, 80),
    next: list(j.next, 3, 200),
    connections: list(j.connections, 2, 300),
  }
}

/** Only the encyclopedia pages the explanation actually used are shown, numbered again from 1. */
export function keepCited(e: Explore, pages: WikiPage[]): { explore: Explore; sources: WikiPage[] } {
  const used = [...new Set(e.parts.flatMap((p) => p.sources))].sort((a, b) => a - b)
  const renumber = new Map(used.map((n, i) => [n, i + 1]))
  return {
    explore: { ...e, parts: e.parts.map((p) => ({ ...p, sources: p.sources.map((n) => renumber.get(n) as number) })) },
    sources: used.map((n) => pages[n - 1]),
  }
}

export function parsePaperExplain(text: string): PaperExplain | null {
  const j = readJson(text)
  if (!j) return null
  const summary = aiText(j.summary)
  if (!summary) return null
  const terms = (Array.isArray(j.terms) ? j.terms : [])
    .map((t) => t as Record<string, unknown>)
    .map((t) => ({ term: aiText(t?.term, 80), meaning: aiText(t?.meaning, 400) }))
    .filter((t) => t.term && t.meaning)
    .slice(0, 6)
  return { summary, question: aiText(j.question), method: aiText(j.method), findings: aiText(j.findings), limits: aiText(j.limits), terms }
}

export function parseIdeas(text: string, paperCount: number): Ideas | null {
  const j = readJson(text)
  if (!j) return null
  const ideas = (v: unknown, max: number): Idea[] =>
    (Array.isArray(v) ? v : [])
      .map((x) => x as Record<string, unknown>)
      .map((x) => ({ text: aiText(x?.text, 400), why: aiText(x?.why, 400), papers: refs(x?.papers, paperCount) }))
      .filter((x) => x.text)
      .slice(0, max)
  const out = { questions: ideas(j.questions, 4), gaps: ideas(j.gaps, 3), conflicts: ideas(j.conflicts, 2) }
  // A disagreement must point at two or more of the results; otherwise it is not shown.
  out.conflicts = out.conflicts.filter((c) => c.papers.length >= 2)
  return out.questions.length || out.gaps.length ? out : null
}

export function parseLesson(text: string): Lesson | null {
  const j = readJson(text)
  if (!j) return null
  const steps = (Array.isArray(j.steps) ? j.steps : [])
    .map((s) => s as Record<string, unknown>)
    .map((s) => ({ heading: aiText(s?.heading, 100), text: aiText(s?.text, 1200) }))
    .filter((s) => s.text)
    .slice(0, 8)
  if (steps.length === 0) return null
  const c = (j.check ?? {}) as Record<string, unknown>
  const check = aiText(c.question, 400) && aiText(c.answer, 800)
    ? { question: aiText(c.question, 400), answer: aiText(c.answer, 800), hint: aiText(c.hint, 300) }
    : null
  return {
    title: aiText(j.title, 120),
    steps,
    simple: aiText(j.simple, 800),
    precise: aiText(j.precise, 1200),
    example: aiText(j.example, 800),
    check,
    mistakes: list(j.mistakes, 3, 400),
    related: list(j.related, 4, 80),
  }
}

export function parseAnswerCheck(text: string): AnswerCheck | null {
  const j = readJson(text)
  if (!j) return null
  const feedback = aiText(j.feedback, 1000)
  if (!feedback) return null
  const verdict = j.verdict === 'right' || j.verdict === 'partly' ? j.verdict : 'notYet'
  return { verdict, feedback }
}

/**
 * "Write my assignment", "অ্যাসাইনমেন্ট লিখে দাও", "thesis likhe dao": a request for work to hand in as one's
 * own. Academy offers to help them understand and plan it instead.
 */
const GHOST_EN =
  /\b(?:write|do|complete|finish|make|prepare)\b.{0,40}\b(?:my|our|an?|the|this)\b.{0,25}\b(?:assignments?|essays?|thesis|theses|homework|term papers?|dissertations?|lab reports?|project reports?|exam answers?)\b|\b(?:assignments?|essays?|thesis|homework|term paper|dissertation)\b.{0,20}\bfor me\b/i
const GHOST_BN =
  /(?:অ্যাসাইনমেন্ট|এসাইনমেন্ট|রচনা|প্রবন্ধ|থিসিস|হোমওয়ার্ক|বাড়ির কাজ|রিপোর্ট|টার্ম পেপার).{0,25}(?:লিখে|করে|বানিয়ে|বানাইয়া)\s*(?:দাও|দিন|দেন|দে)/u
const GHOST_BANGLISH = /\b(?:assignment|essay|thesis|homework|report|rochona)\b.{0,25}\b(?:likhe|kore|baniye|banai|bana)\s*(?:dao|dau|den|de|diben|dib)\b/i

/** "How to write an essay", "how do I write my report": a question about the skill, which Academy gladly teaches. */
const ASKS_HOW = /\bhow\s+(?:to|do|can|could|should|would)\b[^.?!]{0,20}\b(?:write|do|complete|finish|make|prepare)\b/i

export function asksForGhostwriting(text: string): boolean {
  return (GHOST_EN.test(text) && !ASKS_HOW.test(text)) || GHOST_BN.test(text) || GHOST_BANGLISH.test(text)
}

/** A topic or question typed into Academy: 2–300 characters, tidied. */
export function cleanAsk(v: unknown, max = 300): string | null {
  if (typeof v !== 'string') return null
  const s = v.replace(/\s+/g, ' ').trim()
  return s.length >= 2 && s.length <= max ? s : null
}

/** Workspace errors from the database, as dictionary keys. */
const SAVE_ERRORS: Record<string, string> = {
  limit: 'limit',
  exists: 'exists',
  bad_title: 'badTitle',
  bad_body: 'tooLong',
  bad_url: 'badUrl',
  not_found: 'notFound',
}
export type SaveError = 'limit' | 'exists' | 'badTitle' | 'tooLong' | 'badUrl' | 'notFound' | 'failed'
export function saveError(message: string): SaveError {
  for (const [code, key] of Object.entries(SAVE_ERRORS)) if (message.includes(code)) return key as SaveError
  return 'failed'
}
