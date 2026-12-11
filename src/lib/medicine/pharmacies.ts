/**
 * Pharmacy finder: pharmacies near the person from OpenStreetMap, the free map that volunteers keep up to date.
 * The location goes from the browser to OpenStreetMap's map service only to find them; BiLuna never stores it.
 * Map data can be out of date, so the page says to call before going.
 */

export type Pharmacy = {
  id: string
  name: string
  lat: number
  lon: number
  distance: number
  phone: string
  hours: string
  address: string
  allDay: boolean
}

export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'

/** The map query: every place tagged as a pharmacy within `radius` metres. */
export function pharmacyQuery(lat: number, lon: number, radius: number): string {
  const r = Math.round(Math.min(Math.max(radius, 200), 10000))
  const at = `${lat.toFixed(5)},${lon.toFixed(5)}`
  return `[out:json][timeout:20];(node["amenity"="pharmacy"](around:${r},${at});way["amenity"="pharmacy"](around:${r},${at}););out center tags 60;`
}

/** Straight-line distance in metres. */
export function distanceM(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(bLat - aLat)
  const dLon = rad(bLon - aLon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h)))
}

type El = { type?: string; id?: number; lat?: number; lon?: number; center?: { lat?: number; lon?: number }; tags?: Record<string, string> }

const t = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Reads the map answer into a list, nearest first, at most 25. Places without a position are dropped. */
export function parsePharmacies(json: unknown, lat: number, lon: number, lang: 'en' | 'bn'): Pharmacy[] {
  const els = json && typeof json === 'object' && Array.isArray((json as { elements?: unknown }).elements) ? ((json as { elements: El[] }).elements) : []
  const out: Pharmacy[] = []
  const seen = new Set<string>()
  for (const e of els) {
    const pLat = typeof e.lat === 'number' ? e.lat : e.center?.lat
    const pLon = typeof e.lon === 'number' ? e.lon : e.center?.lon
    if (typeof pLat !== 'number' || typeof pLon !== 'number') continue
    const tags = e.tags ?? {}
    const name = (lang === 'bn' ? t(tags['name:bn']) : t(tags['name:en'])) || t(tags.name) || t(tags['name:en']) || t(tags['name:bn'])
    const id = `${e.type ?? 'node'}/${e.id ?? out.length}`
    if (seen.has(id)) continue
    seen.add(id)
    const hours = t(tags.opening_hours, 80)
    out.push({
      id,
      name,
      lat: pLat,
      lon: pLon,
      distance: distanceM(lat, lon, pLat, pLon),
      phone: t(tags.phone || tags['contact:phone'], 40),
      hours,
      address: [t(tags['addr:housenumber'], 20), t(tags['addr:street'], 60), t(tags['addr:city'], 40)].filter(Boolean).join(', '),
      allDay: hours === '24/7',
    })
  }
  return out.sort((a, b) => a.distance - b.distance).slice(0, 25)
}

/** Directions from the phone's map app to a pharmacy (only the pharmacy's position is in the link). */
export const directionsUrl = (p: Pick<Pharmacy, 'lat' | 'lon'>) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`

/** "350 m" or "1.4 km". */
export function formatDistance(m: number, lang: 'en' | 'bn'): string {
  const n = (x: number, d = 0) => x.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', { maximumFractionDigits: d })
  return m < 1000 ? `${n(Math.round(m / 10) * 10)} ${lang === 'bn' ? 'মি.' : 'm'}` : `${n(m / 1000, 1)} ${lang === 'bn' ? 'কি.মি.' : 'km'}`
}
