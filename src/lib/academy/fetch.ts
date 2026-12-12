import 'server-only'
import { serviceSuspended } from '@/lib/security/switches'
import type { Lang } from '@/lib/i18n/lang'
import { CONTACT, keywordQuery, parseWiki, parseWork, parseWorks, weave, wikiUrl, workUrl, worksUrl, type Paper, type PaperSort, type WikiPage } from './sources'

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
  if (await serviceSuspended('papers')) return null
  const body = await getJson(worksUrl(q, sort, fromYear))
  return body === null ? null : parseWorks(body)
}

export async function getPaper(id: string): Promise<Paper | null> {
  if (await serviceSuspended('papers')) return null
  const body = await getJson(workUrl(id))
  return body === null ? null : parseWork(body)
}

async function searchWiki(q: string, lang: Lang): Promise<WikiPage[] | null> {
  const keys = keywordQuery(q)
  const [whole, key] = await Promise.all([
    getJson(wikiUrl(q, lang), 10_000),
    keys && keys !== q ? getJson(wikiUrl(keys, lang), 10_000) : Promise.resolve(null),
  ])
  if (whole === null && key === null) return null
  // Bangla search finds pages by their key words far better than by a whole question; English is the other way round.
  const a = whole === null ? [] : parseWiki(whole, lang)
  const b = key === null ? [] : parseWiki(key, lang)
  return lang === 'bn' ? weave(b, a, 4) : weave(a, b, 4)
}

/** Encyclopedia pages for a topic: Bangla Wikipedia first for Bangla, then English when it has nothing. */
export async function wikiPages(q: string, lang: Lang): Promise<WikiPage[] | null> {
  if (await serviceSuspended('encyclopedia')) return null
  const pages = await searchWiki(q, lang)
  if (lang === 'en' || (pages && pages.length > 0)) return pages
  return (await searchWiki(q, 'en')) ?? pages
}
