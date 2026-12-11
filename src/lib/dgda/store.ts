import 'server-only'
import { db } from '@/lib/health/chat-store'
import type { Alert, RegisterImportRow, RegisterRow } from './logic'

/**
 * Reading the official copies (public data: anyone may read, nobody may write through the API) and, for the owner's
 * account only, saving fresh copies (0029-0031 migrations).
 */

type Row = { trade_name: string; generic: string | null; form: string | null; company: string | null; dar_number: string | null; exact?: boolean }
const toRow = (r: Row): RegisterRow => ({ tradeName: r.trade_name, generic: r.generic, form: r.form, company: r.company, dar: r.dar_number, exact: r.exact ?? false })

/** Register rows for each name, in the same order as the names. */
export async function lookupMany(names: string[]): Promise<RegisterRow[][]> {
  const list = names.slice(0, 30)
  const out: RegisterRow[][] = list.map(() => [])
  if (!list.length) return out
  const { data, error } = await (await db()).rpc('dgda_lookup_many', { qs: list })
  if (error || !Array.isArray(data)) return out
  for (const r of data as (Row & { q_index: number })[]) out[r.q_index - 1]?.push(toRow(r))
  return out
}

export async function lookupName(q: string): Promise<RegisterRow[] | null> {
  const { data, error } = await (await db()).rpc('dgda_lookup', { q })
  return error || !Array.isArray(data) ? null : (data as Row[]).map(toRow)
}

export async function lookupDar(dar: string): Promise<RegisterRow[] | null> {
  const { data, error } = await (await db()).rpc('dgda_by_dar', { dar })
  return error || !Array.isArray(data) ? null : (data as Row[]).map((r) => toRow({ ...r, exact: true }))
}

export async function listAlerts(): Promise<Alert[]> {
  const { data } = await (await db())
    .from('drug_alerts')
    .select('source_id, product, generic, manufacturer, batches, source, risk_class, alert_type, issued_on, status, reason, action, url')
    .order('issued_on', { ascending: false, nullsFirst: false })
    .limit(200)
  return (
    (data ?? []) as {
      source_id: number | null
      product: string
      generic: string | null
      manufacturer: string | null
      batches: string | null
      source: string
      risk_class: string | null
      alert_type: string
      issued_on: string | null
      status: string | null
      reason: string | null
      action: string | null
      url: string | null
    }[]
  ).map((a) => ({
    id: a.source_id,
    product: a.product,
    generic: a.generic,
    manufacturer: a.manufacturer,
    batches: a.batches,
    source: a.source,
    riskClass: a.risk_class,
    alertType: a.alert_type,
    issuedOn: a.issued_on,
    status: a.status,
    reason: a.reason,
    action: a.action,
    url: a.url,
  }))
}

export type Copy = { name: 'dgda_register' | 'dgda_alerts'; sourceUrl: string; sourceUpdated: string | null; copiedAt: string; rows: number }

export async function copies(): Promise<Copy[]> {
  const { data } = await (await db()).from('reference_copies').select('name, source_url, source_updated, copied_at, rows')
  return ((data ?? []) as { name: Copy['name']; source_url: string; source_updated: string | null; copied_at: string; rows: number }[]).map((c) => ({
    name: c.name,
    sourceUrl: c.source_url,
    sourceUpdated: c.source_updated,
    copiedAt: c.copied_at,
    rows: c.rows,
  }))
}

// ---------- The owner's updates (the database refuses everyone else) ----------

export async function saveRegisterPage(rows: RegisterImportRow[], started: string): Promise<number | null> {
  const { data, error } = await (await db()).rpc('admin_save_register_page', { p_rows: rows, p_started: started })
  return error ? null : Number(data)
}

export async function finishRegister(started: string, expected: number, sourceUpdated: string | null): Promise<number | 'incomplete' | null> {
  const { data, error } = await (await db()).rpc('admin_finish_register', { p_started: started, p_expected: expected, p_source_updated: sourceUpdated })
  if (error) return error.message === 'incomplete' ? 'incomplete' : null
  return Number(data)
}

export async function saveAlerts(alerts: Alert[]): Promise<number | null> {
  const rows = alerts.map((a) => ({ ...a, sourceId: a.id }))
  const { data, error } = await (await db()).rpc('admin_save_alerts', { p_rows: rows })
  return error ? null : Number(data)
}
