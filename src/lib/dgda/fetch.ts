import 'server-only'
import { serviceSuspended } from '@/lib/security/switches'
import { ALERTS_URL, parseAlertIds, parseAlertPage, parseRegisterPage, REGISTER_PAGE_SIZE, REGISTER_URL, uniqueAlerts, type Alert, type RegisterImportRow } from './logic'

/** Fetching DGDA's public pages from BiLuna's server (the owner's Update buttons). */

async function get(url: string, accept: string, timeoutMs = 25_000): Promise<Response> {
  return fetch(url, { headers: { Accept: accept, 'User-Agent': 'BiLuna (healthcare.biluna@gmail.com)' }, cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) })
}

/** How many products the register has, and when it was last changed at the source. */
export async function registerInfo(): Promise<{ total: number; updated: string | null } | null> {
  if (await serviceSuspended('dgda')) return null
  try {
    const [count, source] = await Promise.all([
      get(`${REGISTER_URL}concepts/?limit=1`, 'application/json'),
      get(REGISTER_URL, 'application/json'),
    ])
    if (!count.ok || !source.ok) return null
    const total = Number(count.headers.get('num_found'))
    const updated = String(((await source.json()) as { updated_on?: string }).updated_on ?? '').slice(0, 10) || null
    return Number.isFinite(total) && total > 0 ? { total, updated } : null
  } catch {
    return null
  }
}

/** One page of the register (1-based). */
export async function registerPage(page: number): Promise<RegisterImportRow[] | null> {
  if (await serviceSuspended('dgda')) return null
  try {
    const res = await get(`${REGISTER_URL}concepts/?limit=${REGISTER_PAGE_SIZE}&verbose=true&page=${page}`, 'application/json', 60_000)
    if (!res.ok) return null
    return parseRegisterPage(await res.json())
  } catch {
    return null
  }
}

/** All dated DGDA and WHO alerts on DGDA's public list, with their details. */
export async function fetchAlerts(): Promise<Alert[] | null> {
  if (await serviceSuspended('dgda')) return null
  try {
    const list = await get(ALERTS_URL, 'text/html')
    if (!list.ok) return null
    const ids = parseAlertIds(await list.text()).slice(0, 300)
    const pages = await Promise.all(
      ids.map(async (id) => {
        try {
          const r = await get(`https://mpcas.dgdagov.info/alerts/view/${id}`, 'text/html')
          return r.ok ? parseAlertPage(await r.text(), id) : null
        } catch {
          return null
        }
      }),
    )
    return uniqueAlerts(pages.filter((a): a is Alert => a !== null))
  } catch {
    return null
  }
}
