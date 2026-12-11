import type { Lang } from '@/lib/i18n/lang'

/**
 * Real sources for BiLuna Academy. Papers come from OpenAlex (a free, open index of scholarly works) and
 * encyclopedia pages from Wikipedia. Everything here is read from what those services returned; the AI never
 * writes a title, an author, a journal, a link or a citation.
 */

export type Paper = {
  /** OpenAlex id, such as W2741809807. */
  id: string
  title: string
  /** Display names, in order. When a paper has very many authors, the first 19 and the last are kept. */
  authors: string[]
  /** True when authors were left out between the 19th and the last. */
  authorsCut: boolean
  year: number | null
  venue: string | null
  volume: string | null
  issue: string | null
  pages: string | null
  /** Bare DOI such as 10.1038/nature12373, or null. */
  doi: string | null
  /** Where to read about it: the DOI link, else the publisher page, else the OpenAlex page. */
  url: string
  /** A free copy, when the index knows one. */
  pdf: string | null
  /** The abstract exactly as the index holds it, or null when it has none. */
  abstract: string | null
  citedBy: number
  type: string | null
}

export type WikiPage = { title: string; extract: string; url: string; lang: Lang }

export const OPENALEX_WORKS = 'https://api.openalex.org/works'
export const CONTACT = 'healthcare.biluna@gmail.com'
const PAPER_FIELDS =
  'id,display_name,authorships,publication_year,primary_location,doi,open_access,abstract_inverted_index,cited_by_count,type,biblio'

/** Collapses spaces and trims; null when nothing is left. */
export function cleanText(v: unknown, max = 2000): string | null {
  if (typeof v !== 'string') return null
  const s = v.replace(/<[^>]{0,200}>/g, '').replace(/\s+/g, ' ').trim()
  return s ? s.slice(0, max) : null
}

/** Only ordinary web links are ever shown or opened. */
export function safeUrl(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 1000) return null
  try {
    const u = new URL(v)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    if (u.username || u.password) return null
    return u.protocol === 'http:' ? `https://${u.href.slice('http://'.length)}` : u.href
  } catch {
    return null
  }
}

/** 10.xxxx/… from "https://doi.org/10.xxxx/…" or a bare DOI; null if it does not look like one. */
export function bareDoi(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const d = v.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '')
  return /^10\.\d{4,9}\/\S{1,300}$/.test(d) ? d : null
}

/** A search box entry, tidied: 2–200 characters, or null. */
export function cleanQuery(v: unknown): string | null {
  const s = cleanText(v, 300)
  if (!s || s.length < 2) return null
  return s.slice(0, 200)
}

/** OpenAlex stores abstracts as word → positions; this puts the words back in order. */
export function rebuildAbstract(index: unknown): string | null {
  if (!index || typeof index !== 'object') return null
  const words: string[] = []
  for (const [word, positions] of Object.entries(index as Record<string, unknown>)) {
    if (!Array.isArray(positions)) continue
    for (const p of positions) if (Number.isInteger(p) && p >= 0 && p < 5000) words[p] = word
  }
  const text = words.filter((w) => w !== undefined).join(' ')
  return cleanText(text, 6000)
}

const isWorkId = (v: string) => /^W\d{1,12}$/.test(v)

/** "https://openalex.org/W123" or "W123" → "W123"; null otherwise. */
export function workId(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const id = v.replace(/^https:\/\/openalex\.org\//, '')
  return isWorkId(id) ? id : null
}

type RawWork = {
  id?: unknown
  display_name?: unknown
  authorships?: { author?: { display_name?: unknown } }[]
  publication_year?: unknown
  primary_location?: { landing_page_url?: unknown; pdf_url?: unknown; source?: { display_name?: unknown } | null } | null
  doi?: unknown
  open_access?: { oa_url?: unknown } | null
  abstract_inverted_index?: unknown
  cited_by_count?: unknown
  type?: unknown
  biblio?: { volume?: unknown; issue?: unknown; first_page?: unknown; last_page?: unknown } | null
}

/** One OpenAlex work → Paper, or null if it has no id or title. */
export function parseWork(raw: unknown): Paper | null {
  if (!raw || typeof raw !== 'object') return null
  const w = raw as RawWork
  const id = workId(w.id)
  const title = cleanText(w.display_name, 500)
  if (!id || !title) return null
  const names = (Array.isArray(w.authorships) ? w.authorships : [])
    .map((a) => cleanText(a?.author?.display_name, 120))
    .filter((n): n is string => Boolean(n))
  const authorsCut = names.length > 20
  const authors = authorsCut ? [...names.slice(0, 19), names[names.length - 1]] : names
  const year = Number.isInteger(w.publication_year) && (w.publication_year as number) > 1000 ? (w.publication_year as number) : null
  const doi = bareDoi(w.doi)
  const landing = safeUrl(w.primary_location?.landing_page_url)
  const b = w.biblio ?? {}
  const first = cleanText(b.first_page, 20)
  const last = cleanText(b.last_page, 20)
  const pages = first ? (last && last !== first ? `${first}–${last}` : first) : null
  return {
    id,
    title,
    authors,
    authorsCut,
    year,
    venue: cleanText(w.primary_location?.source?.display_name, 300),
    volume: cleanText(b.volume, 20),
    issue: cleanText(b.issue, 20),
    pages,
    doi,
    url: doi ? `https://doi.org/${doi}` : (landing ?? `https://openalex.org/${id}`),
    pdf: safeUrl(w.open_access?.oa_url) ?? safeUrl(w.primary_location?.pdf_url),
    abstract: rebuildAbstract(w.abstract_inverted_index),
    citedBy: Number.isInteger(w.cited_by_count) ? (w.cited_by_count as number) : 0,
    type: cleanText(w.type, 40),
  }
}

/** An OpenAlex search reply → its papers, in the order given. */
export function parseWorks(body: unknown): Paper[] {
  const results = (body as { results?: unknown[] } | null)?.results
  if (!Array.isArray(results)) return []
  const seen = new Set<string>()
  return results.map(parseWork).filter((p): p is Paper => p !== null && !seen.has(p.id) && Boolean(seen.add(p.id)))
}

export type PaperSort = 'relevance' | 'cited' | 'newest'

/** The OpenAlex address for a search, with an optional "from year". */
export function worksUrl(q: string, sort: PaperSort = 'relevance', fromYear: number | null = null, perPage = 10): string {
  const p = new URLSearchParams({ search: q, per_page: String(perPage), select: PAPER_FIELDS, mailto: CONTACT })
  if (fromYear && fromYear > 1900 && fromYear <= 2100) p.set('filter', `from_publication_date:${fromYear}-01-01`)
  if (sort === 'cited') p.set('sort', 'cited_by_count:desc')
  if (sort === 'newest') p.set('sort', 'publication_date:desc')
  return `${OPENALEX_WORKS}?${p.toString()}`
}

export function workUrl(id: string): string {
  return `${OPENALEX_WORKS}/${id}?${new URLSearchParams({ select: PAPER_FIELDS, mailto: CONTACT }).toString()}`
}

/** The Wikipedia address that searches and returns each page's opening paragraphs and link, in one call. */
export function wikiUrl(q: string, lang: Lang, limit = 3): string {
  const p = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: q,
    gsrlimit: String(limit),
    prop: 'extracts|info',
    exintro: '1',
    explaintext: '1',
    exchars: '1500',
    inprop: 'url',
    format: 'json',
    formatversion: '2',
    utf8: '1',
  })
  return `https://${lang}.wikipedia.org/w/api.php?${p.toString()}`
}

/** A Wikipedia reply → its pages, best match first. Pages without text (lists, empty stubs) are dropped. */
export function parseWiki(body: unknown, lang: Lang): WikiPage[] {
  const pages = (body as { query?: { pages?: unknown[] } } | null)?.query?.pages
  if (!Array.isArray(pages)) return []
  return pages
    .map((p) => p as { title?: unknown; extract?: unknown; fullurl?: unknown; index?: unknown })
    .sort((a, b) => Number(a.index ?? 99) - Number(b.index ?? 99))
    .map((p) => {
      const title = cleanText(p.title, 200)
      const extract = cleanText(p.extract, 1600)
      const url = safeUrl(p.fullurl)
      // Disambiguation pages ("… may refer to") list other pages; they explain nothing.
      const listPage = !title || /\((disambiguation|দ্ব্যর্থতা নিরসন)\)/i.test(title) || /may refer to|দ্বারা বোঝানো হতে পারে/i.test(extract ?? '')
      return title && extract && !listPage && extract.length >= 40 && url && new URL(url).hostname === `${lang}.wikipedia.org`
        ? { title, extract, url, lang }
        : null
    })
    .filter((p): p is WikiPage => p !== null)
}

const STOP_EN = new Set(
  'what why how who when where which whose is are was were be been do does did done the a an of to in on at for and or but can could would should will it its this that these those me my i you your we our they their explain tell about please work works happen happens mean means made make'.split(' '),
)
const STOP_BN = new Set(
  'কী কি কেন কীভাবে কিভাবে কোথায় কখন কে কারা কোন কোনো হয় হয় হলো হল হয়েছে করে করা তৈরি বলো বলুন বলেন বুঝিয়ে বুঝাও দাও দিন সম্পর্কে নিয়ে আমাকে আমায় এর এটা এটি এই সেই কাজ ও এবং বা মানে আসলে দেখায় দেখা যায় লাগে থাকে'.split(' '),
)

// Banglish question words: "photosynthesis ki vabe kaj kore" → "photosynthesis".
const STOP_BANGLISH = new Set(
  'ki kivabe kibhabe vabe bhabe keno kno kothay kokhon ke kon hoy hoi hocche hoyche kaj kore kora korte toiri tairi bolo bolen bujhao bujhiye dao den shomporke somporke niye amake amk ar er ta tar ei eta eita mane'.split(' '),
)

/** The key words of a question, for an encyclopedia search: "ব্ল্যাক হোল কীভাবে তৈরি হয়?" → "ব্ল্যাক হোল". */
export function keywordQuery(text: string): string {
  const words = text
    .replace(/[?？!.,;:।"“”'‘’()[\]]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const kept = words.filter((w) => !STOP_EN.has(w.toLowerCase()) && !STOP_BANGLISH.has(w.toLowerCase()) && !STOP_BN.has(w))
  return (kept.length ? kept : words).join(' ').slice(0, 200)
}

/** Two result lists woven together, first list first, without repeats, up to `max`. */
export function weave(a: WikiPage[], b: WikiPage[], max: number): WikiPage[] {
  const out: WikiPage[] = []
  for (let i = 0; i < Math.max(a.length, b.length) && out.length < max; i++) {
    for (const p of [a[i], b[i]]) if (p && out.length < max && !out.some((o) => o.url === p.url)) out.push(p)
  }
  return out
}
