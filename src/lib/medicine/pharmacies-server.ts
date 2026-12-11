import 'server-only'
import { parsePharmacies, pharmacyQuery, type Pharmacy } from './pharmacies'

/**
 * Asks OpenStreetMap's free map services for pharmacies near a point, from BiLuna's server (so the map service
 * never sees the person's internet address). The public services are shared and sometimes busy or down, so each
 * is tried in turn. The position is used for this one search and not stored or logged.
 */
const SERVICES = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]

async function ask(url: string, query: string): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'BiLuna/1.0 (+https://biluna.vercel.app)' },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(12000),
      cache: 'no-store',
    })
    if (!res.ok) return null
    const json = (await res.json().catch(() => null)) as { elements?: unknown } | null
    return json && Array.isArray(json.elements) ? json : null
  } catch {
    return null
  }
}

export async function findPharmacies(lat: number, lon: number, lang: 'en' | 'bn'): Promise<Pharmacy[] | null> {
  for (const radius of [2000, 5000]) {
    let answer: unknown | null = null
    for (const url of SERVICES) {
      answer = await ask(url, pharmacyQuery(lat, lon, radius))
      if (answer) break
    }
    if (!answer) return null
    const list = parsePharmacies(answer, lat, lon, lang)
    if (list.length >= 3 || radius === 5000) return list
  }
  return []
}

/** A position inside Bangladesh and its neighbours (generous box), rounded to about 100 m. */
export function cleanPosition(lat: unknown, lon: unknown): { lat: number; lon: number } | null {
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) return null
  if (lat < 18 || lat > 30 || lon < 84 || lon > 96) return null
  return { lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 }
}
