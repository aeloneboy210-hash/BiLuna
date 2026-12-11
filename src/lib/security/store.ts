import 'server-only'
import { db } from '@/lib/health/chat-store'
import type { AuditRow, HistoryEntry, MyAction, SignIn, SummaryKind } from './logic'
import { describeDevice, SUMMARY_KINDS } from './logic'

/** Privacy and security reads and writes. Each runs as the signed-in person; the database allows only their own (0034–0037). */

export async function dataSummary(): Promise<{ kind: SummaryKind; n: number }[]> {
  const { data, error } = await (await db()).rpc('my_data_summary')
  if (error || !Array.isArray(data)) return []
  return (data as { kind: string; n: number }[])
    .filter((r) => (SUMMARY_KINDS as readonly string[]).includes(r.kind))
    .map((r) => ({ kind: r.kind as SummaryKind, n: Number(r.n) || 0 }))
}

export async function accessHistory(limit = 100): Promise<HistoryEntry[]> {
  const { data, error } = await (await db()).rpc('my_access_history', { p_limit: limit })
  if (error || !Array.isArray(data)) return []
  return (data as { at: string; action: string; actor_role: string; actor_name: string | null; by_me: boolean }[]).map((r) => ({
    at: r.at,
    action: r.action,
    role: r.actor_role,
    name: r.actor_name,
    byMe: r.by_me === true,
  }))
}

export async function dataExport(): Promise<Record<string, unknown> | null> {
  const { data, error } = await (await db()).rpc('my_data_export')
  return error || !data || typeof data !== 'object' ? null : (data as Record<string, unknown>)
}

export async function signIns(): Promise<SignIn[]> {
  const { data, error } = await (await db()).rpc('my_sessions')
  if (error || !Array.isArray(data)) return []
  return (data as { id: string; signed_in_at: string; last_active: string; device: string; network: string | null; two_step: boolean; current: boolean }[]).map((s) => ({
    id: s.id,
    signedInAt: s.signed_in_at,
    lastActive: s.last_active,
    device: describeDevice(s.device),
    network: s.network,
    twoStep: s.two_step === true,
    current: s.current === true,
  }))
}

export async function endSignIn(id: string): Promise<boolean> {
  const { data, error } = await (await db()).rpc('end_my_session', { p_id: id })
  return !error && data === true
}

/** Adds one of the person's own account actions to their history. False if it could not be written. */
export async function logMyAction(action: MyAction): Promise<boolean> {
  const { error } = await (await db()).rpc('log_my_action', { p_action: action })
  return !error
}

/** A family helper looking at the medicines of the person they help (once a day per person). */
export async function logHelperView(patientId: string): Promise<void> {
  await (await db()).rpc('log_helper_view', { p_patient: patientId })
}

export async function isAdminAccount(): Promise<boolean> {
  const { data, error } = await (await db()).rpc('am_i_admin_account')
  return !error && data === true
}

export async function auditRecent(limit = 100): Promise<AuditRow[] | null> {
  const { data, error } = await (await db()).rpc('admin_audit_recent', { p_limit: limit })
  if (error || !Array.isArray(data)) return null
  return (data as { id: number; at: string; actor_role: string; action: string; object_type: string | null; subject_name: string | null }[]).map((r) => ({
    id: Number(r.id),
    at: r.at,
    role: r.actor_role,
    action: r.action,
    objectType: r.object_type,
    subjectName: r.subject_name,
  }))
}

export async function verifyAudit(): Promise<{ total: number; brokenAt: number | null } | null> {
  const { data, error } = await (await db()).rpc('admin_verify_audit')
  const row = Array.isArray(data) ? (data[0] as { total: number; broken_at: number | null } | undefined) : undefined
  if (error || !row) return null
  return { total: Number(row.total), brokenAt: row.broken_at === null ? null : Number(row.broken_at) }
}
