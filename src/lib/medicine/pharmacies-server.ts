import 'server-only'
import { serviceSuspended } from '@/lib/security/switches'
import { parsePharmacies, pharmacyQuery, type Pharmacy } from './pharmacies'

/**
 * Asks OpenStreetMap's free map services for pharmacies near a point, from BiLuna's server (so the map service
 * never sees the person's internet address). The place search goes first; the shared map query services, which
 * are often busy or refuse shared servers, are tried after it. The position is used once and not stored or logged.
 */
const SERVICES = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]

/** What each service said, for the preview-only test page. */
export type Trace = string[]

async function ask(url: string, query: string, trace?: Trace): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'BiLuna/1.0 (+https://biluna.vercel.app)' },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(12000),
      cache: 'no-store',
    })
    if (!res.ok) {
      trace?.push(`${new URL(url).host} ${res.status}`)
      return null
    }
    const text = await res.text()
    let json: { elements?: unknown } | null = null
    try {
      json = JSON.parse(text)
    } catch {
      json = null
    }
    if (!json || !Array.isArray(json.elements)) {
      trace?.push(`${new URL(url).host} not-json ${text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 120)}`)
      return null
    }
    trace?.push(`${new URL(url).host} ok ${json.elements.length}`)
    return json
  } catch (e) {
    trace?.push(`${new URL(url).host} error ${e instanceof Error ? e.name : 'unknown'}`)
    return null
  }
}

/**
 * OpenStreetMap's place search (Nominatim), asked for pharmacies in a box around the point.
 * Its rules allow light use with a named app; BiLuna asks once per search, from its server.
 */
async function askNominatim(lat: number, lon: number, radius: number, trace?: Trace): Promise<unknown | null> {
  // A box about as wide as the search radius (1° of latitude is about 111 km).
  const d = radius / 111000
  const params = new URLSearchParams({
    format: 'jsonv2',
    amenity: 'pharmacy',
    viewbox: `${(lon - d).toFixed(3)},${(lat + d).toFixed(3)},${(lon + d).toFixed(3)},${(lat - d).toFixed(3)}`,
    bounded: '1',
    limit: '40',
    extratags: '1',
    addressdetails: '1',
  })
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
      headers: { 'user-agent': 'BiLuna/1.0 (+https://biluna.vercel.app)', 'accept-language': 'en,bn' },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    })
    if (!res.ok) {
      trace?.push(`nominatim ${res.status}`)
      return null
    }
    const rows = (await res.json().catch(() => null)) as
      | { osm_type?: string; osm_id?: number; lat?: string; lon?: string; name?: string; extratags?: Record<string, string>; address?: Record<string, string> }[]
      | null
    if (!Array.isArray(rows)) return null
    trace?.push(`nominatim ok ${rows.length}`)
    // Shaped like the map service's answer, so one reader handles both.
    return {
      elements: rows.map((r) => ({
        type: r.osm_type,
        id: r.osm_id,
        lat: Number(r.lat),
        lon: Number(r.lon),
        tags: {
          name: r.name ?? '',
          phone: r.extratags?.phone ?? '',
          opening_hours: r.extratags?.opening_hours ?? '',
          'addr:street': r.address?.road ?? '',
          'addr:city': r.address?.city ?? r.address?.town ?? r.address?.suburb ?? '',
        },
      })),
    }
  } catch (e) {
    trace?.push(`nominatim error ${e instanceof Error ? e.name : 'unknown'}`)
    return null
  }
}

export async function findPharmacies(lat: number, lon: number, lang: 'en' | 'bn', trace?: Trace): Promise<Pharmacy[] | null> {
  if (await serviceSuspended('maps')) return null
  for (const radius of [2000, 5000]) {
    // The place search answers reliably; the map query services are tried if it does not.
    let answer: unknown | null = await askNominatim(lat, lon, radius, trace)
    for (const url of SERVICES) {
      if (answer) break
      answer = await ask(url, pharmacyQuery(lat, lon, radius), trace)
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
