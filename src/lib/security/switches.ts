import 'server-only'
import { createClient } from '@/lib/supabase/server'

/**
 * Off switches for outside services (0040). When the owner suspends one — for example because it may be compromised —
 * BiLuna stops calling it and says the feature is unavailable for now. Read at most every 30 seconds per server.
 * If the switches cannot be read at all (the database is down), services stay on: a switch can only turn things off.
 */
export const SERVICES = ['ai', 'papers', 'encyclopedia', 'dgda', 'maps'] as const
export type Service = (typeof SERVICES)[number]

let cache: { at: number; off: Set<string> } | null = null
const FRESH_MS = 30_000

export async function serviceSuspended(service: Service): Promise<boolean> {
  if (!cache || Date.now() - cache.at > FRESH_MS) {
    try {
      const supabase = await createClient()
      const { data, error } = supabase ? await supabase.from('service_switches').select('service, suspended') : { data: null, error: true }
      if (!error && Array.isArray(data)) {
        cache = { at: Date.now(), off: new Set((data as { service: string; suspended: boolean }[]).filter((r) => r.suspended).map((r) => r.service)) }
      }
    } catch {
      // Outside a request (no cookies) or no database: keep the last known state.
    }
  }
  return cache?.off.has(service) ?? false
}

/** For tests, and right after the owner changes a switch. */
export function forgetSwitches() {
  cache = null
}
