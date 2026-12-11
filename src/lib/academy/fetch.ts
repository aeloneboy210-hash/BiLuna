import 'server-only'
import type { Lang } from '@/lib/i18n/lang'
import { CONTACT, parseWiki, parseWork, parseWorks, wikiUrl, workUrl, worksUrl, type Paper, type PaperSort, type WikiPage } from './sources'

/** Reading OpenAlex and Wikipedia from BiLuna's server. A failure returns null, never made-up results. */

async function getJson(url: string, timeoutMs = 15_000): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': `BiLuna Academy (${CONTACT})` },
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

export async function searchPapers(q: string, sort: PaperSort = 'relevance', fromYear: number | null = null): Promise<Paper[] | null> {
  const body = await getJson(worksUrl(q, sort, fromYear))
  return body === null ? null : parseWorks(body)
}

export async function getPaper(id: string): Promise<Paper | null> {
  const body = await getJson(workUrl(id))
  return body === null ? null : parseWork(body)
}

/** Encyclopedia pages for a topic: Bangla Wikipedia first for Bangla, then English when it has nothing. */
export async function wikiPages(q: string, lang: Lang): Promise<WikiPage[] | null> {
  const first = await getJson(wikiUrl(q, lang), 10_000)
  const pages = first === null ? null : parseWiki(first, lang)
  if (lang === 'en' || (pages && pages.length > 0)) return pages
  const en = await getJson(wikiUrl(q, 'en'), 10_000)
  return en === null ? pages : parseWiki(en, 'en')
}
