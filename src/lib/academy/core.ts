import 'server-only'
import { detectDanger, type DangerKind } from '@/lib/health/danger'
import { typedLang } from '@/lib/health/lang-detect'
import { parseLang, type Lang } from '@/lib/i18n/lang'
import { askAi } from './ai'
import { getPaper, searchPapers, wikiPages } from './fetch'
import {
  asksForGhostwriting,
  checkRequest,
  cleanAsk,
  chatRequest,
  ideasRequest,
  lessonRequest,
  paperRequest,
  parseAnswerCheck,
  parseChat,
  parseSearchWords,
  searchWordsRequest,
  parseLevelChoice,
  parseIdeas,
  parseLesson,
  parseLevel,
  parsePaperExplain,
  type AnswerCheck,
  type ChatAnswer,
  type ChatSource,
  type ChatTurn,
  type Ideas,
  type Lesson,
  type PaperExplain,
  keepCited,
} from './logic'
import { cleanQuery, keywordQuery, workId, type Paper, type PaperSort, type WikiPage } from './sources'

/**
 * BiLuna Academy's AI and search requests. `spend` counts one AI use in the person's daily allowance; the preview-only
 * test page passes one that always allows.
 */
export type Spend = () => Promise<'ok' | 'limit' | 'error'>

export type AiFail = { ok: false; error: 'invalid' | 'few' | 'ghost' | 'busy' | 'limit' | 'error' | 'noAbstract' } | { ok: false; error: 'danger'; danger: DangerKind }

/** The answer's language: the one they typed in (Banglish counts as Bangla), else the site's. */
const answerLang = (text: string, site: unknown): Lang => typedLang(text) ?? parseLang(String(site))

/** Checks shared by every request that the AI answers. */
async function before(text: string, spend: Spend): Promise<AiFail | null> {
  const danger = detectDanger(text)
  if (danger) return { ok: false, error: 'danger', danger }
  if (asksForGhostwriting(text)) return { ok: false, error: 'ghost' }
  const quota = await spend()
  if (quota !== 'ok') return { ok: false, error: quota === 'limit' ? 'limit' : 'error' }
  return null
}

export type ChatResult = { ok: true; answer: ChatAnswer; sources: ChatSource[]; lang: Lang; chosen: boolean } | AiFail

const authorsShort = (p: Paper) => (p.authors.length > 2 ? `${p.authors[0]} et al.` : p.authors.join(', '))

/** The earlier turns the browser sends back: at most 3, each cut short. They only give the AI context. */
function cleanHistory(v: unknown): ChatTurn[] {
  return (Array.isArray(v) ? v : [])
    .map((t) => t as Record<string, unknown>)
    .map((t) => ({ q: cleanAsk(t?.q, 300) ?? '', a: typeof t?.a === 'string' ? t.a.replace(/\s+/g, ' ').trim().slice(0, 600) : '' }))
    .filter((t) => t.q && t.a)
    .slice(-3)
}

/**
 * Academy chat: BiLuna works out the question's level (unless the learner chose one), gives the best-supported answer
 * first, other answers people give, and detail. Its sources are encyclopedia pages and research papers BiLuna fetched;
 * only those the answer used are shown.
 */
export async function runChat(question: string, level: string, history: unknown, site: string, spend: Spend): Promise<ChatResult> {
  const ask = cleanAsk(question, 500)
  if (!ask) return { ok: false, error: 'invalid' }
  const stop = await before(ask, spend)
  if (stop) return stop
  const lang = answerLang(ask, site)
  const turns = cleanHistory(history)
  const choice = parseLevelChoice(level)
  // A follow-up such as "why?" needs the earlier question to find sources.
  const topic = ask.length < 25 && turns.length ? `${turns[turns.length - 1].q} ${ask}` : ask
  const keys = keywordQuery(topic)
  let pages: WikiPage[] = []
  let papers: Paper[] | null = null
  if (/[a-z]{3}/i.test(keys)) {
    const [found, research] = await Promise.all([wikiPages(topic, lang), searchPapers(keys)])
    pages = (found ?? []).slice(0, 4)
    papers = research
  } else {
    // No English words (a Bangla question): Bangla Wikipedia search is weak, so BiLuna first names the topic in English
    // and Bangla, then searches both Wikipedias and the research index. This counts as part of the same answer.
    const ask2 = searchWordsRequest(topic)
    const w = await askAi(ask2.system, ask2.user)
    const words = w.ok ? parseSearchWords(w.text) : null
    const [bn, en, research] = await Promise.all([
      wikiPages(words?.bn || keys, 'bn'),
      words?.en ? wikiPages(words.en, 'en') : Promise.resolve(null),
      words?.en ? searchPapers(words.en) : Promise.resolve(null),
    ])
    pages = [...(bn ?? []).filter((p) => p.lang === 'bn').slice(0, 2), ...(en ?? []).slice(0, 2)]
    papers = research
  }
  const sources: ChatSource[] = [
    ...pages.map((p): ChatSource => ({ kind: 'wiki', title: p.title, url: p.url, lang: p.lang, text: p.extract })),
    ...(papers ?? [])
      .filter((p) => p.abstract)
      .slice(0, 3)
      .map((p): ChatSource => ({ kind: 'paper', title: p.title, url: p.url, year: p.year, venue: p.venue, authors: authorsShort(p), text: (p.abstract ?? '').slice(0, 700) })),
  ]
  const req = chatRequest(ask, choice, lang, sources, turns)
  const r = await askAi(req.system, req.user)
  if (!r.ok) return { ok: false, error: r.error }
  const parsed = parseChat(r.text, sources.length)
  if (!parsed) return { ok: false, error: 'error' }
  const { answer, sources: used } = keepCited(choice === 'auto' ? parsed : { ...parsed, level: choice }, sources)
  return { ok: true, answer, sources: used.map((s) => ({ ...s, text: '' })), lang, chosen: choice !== 'auto' }
}

export type LessonResult = { ok: true; lesson: Lesson; sources: WikiPage[]; lang: Lang } | AiFail

export async function runLesson(concept: string, level: string, site: string, spend: Spend): Promise<LessonResult> {
  const ask = cleanAsk(concept, 200)
  if (!ask) return { ok: false, error: 'invalid' }
  const stop = await before(ask, spend)
  if (stop) return stop
  const lang = answerLang(ask, site)
  const req = lessonRequest(ask, parseLevel(level), lang)
  const [r, pages] = await Promise.all([askAi(req.system, req.user), wikiPages(ask, lang)])
  if (!r.ok) return { ok: false, error: r.error }
  const lesson = parseLesson(r.text)
  if (!lesson) return { ok: false, error: 'error' }
  return { ok: true, lesson, sources: (pages ?? []).slice(0, 2), lang }
}

export type CheckResult = { ok: true; check: AnswerCheck } | AiFail

export async function runCheck(concept: string, question: string, answer: string, attempt: string, site: string, spend: Spend): Promise<CheckResult> {
  const c = cleanAsk(concept, 200)
  const q = cleanAsk(question, 400)
  const a = cleanAsk(answer, 800)
  const mine = cleanAsk(attempt, 1500)
  if (!c || !q || !a || !mine) return { ok: false, error: 'invalid' }
  const danger = detectDanger(mine)
  if (danger) return { ok: false, error: 'danger', danger }
  const quota = await spend()
  if (quota !== 'ok') return { ok: false, error: quota === 'limit' ? 'limit' : 'error' }
  const req = checkRequest(c, q, a, mine, answerLang(mine, site))
  const r = await askAi(req.system, req.user)
  if (!r.ok) return { ok: false, error: r.error }
  const check = parseAnswerCheck(r.text)
  return check ? { ok: true, check } : { ok: false, error: 'error' }
}

const SORTS: PaperSort[] = ['relevance', 'cited', 'newest']
const sortOf = (v: unknown): PaperSort => (SORTS.includes(v as PaperSort) ? (v as PaperSort) : 'relevance')
const yearOf = (v: unknown): number | null => {
  const y = Number(v)
  return Number.isInteger(y) && y >= 1900 && y <= 2100 ? y : null
}

export type SearchResult = { ok: true; papers: Paper[]; danger: DangerKind | null } | { ok: false; error: 'invalid' | 'error' }

/** Searching papers asks no AI, so it does not count in the daily allowance. */
export async function runSearch(q: string, sort: string, fromYear: string | number | null): Promise<SearchResult> {
  const query = cleanQuery(q)
  if (!query) return { ok: false, error: 'invalid' }
  const papers = await searchPapers(query, sortOf(sort), yearOf(fromYear))
  if (papers === null) return { ok: false, error: 'error' }
  return { ok: true, papers, danger: detectDanger(query) }
}

export type PaperResult = { ok: true; explain: PaperExplain; lang: Lang } | AiFail

/** The paper is fetched again here, so the AI reads the abstract OpenAlex holds, never text sent from the browser. */
export async function runExplain(paperId: string, level: string, site: string, spend: Spend): Promise<PaperResult> {
  const id = workId(paperId)
  if (!id) return { ok: false, error: 'invalid' }
  const paper = await getPaper(id)
  if (!paper) return { ok: false, error: 'error' }
  if (!paper.abstract) return { ok: false, error: 'noAbstract' }
  const quota = await spend()
  if (quota !== 'ok') return { ok: false, error: quota === 'limit' ? 'limit' : 'error' }
  const lang = parseLang(site)
  const req = paperRequest(paper, parseLevel(level), lang)
  const r = await askAi(req.system, req.user)
  if (!r.ok) return { ok: false, error: r.error }
  const explain = parsePaperExplain(r.text)
  return explain ? { ok: true, explain, lang } : { ok: false, error: 'error' }
}

export type IdeasResult = { ok: true; ideas: Ideas; papers: Paper[]; lang: Lang } | AiFail

/** Research questions and gaps from the same search, run again here so every numbered paper is real. */
export async function runIdeas(q: string, sort: string, fromYear: string | number | null, site: string, spend: Spend): Promise<IdeasResult> {
  const query = cleanQuery(q)
  if (!query) return { ok: false, error: 'invalid' }
  const stop = await before(query, spend)
  if (stop) return stop
  const found = await searchPapers(query, sortOf(sort), yearOf(fromYear))
  if (found === null) return { ok: false, error: 'error' }
  const papers = found.slice(0, 8)
  if (papers.length < 2) return { ok: false, error: 'few' }
  const lang = answerLang(query, site)
  const req = ideasRequest(query, papers, lang)
  const r = await askAi(req.system, req.user)
  if (!r.ok) return { ok: false, error: r.error }
  const ideas = parseIdeas(r.text, papers.length)
  return ideas ? { ok: true, ideas, papers, lang } : { ok: false, error: 'error' }
}

