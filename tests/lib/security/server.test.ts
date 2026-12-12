import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))

/** The security reads and writes against a stand-in database with the real function and argument names (0034–0037). */
const SIGNATURES: Record<string, string[]> = {
  my_data_summary: [],
  my_access_history: ['p_limit'],
  my_data_export: [],
  my_sessions: [],
  end_my_session: ['p_id'],
  log_my_action: ['p_action'],
  log_helper_view: ['p_patient'],
  am_i_admin_account: [],
  admin_audit_recent: ['p_limit'],
  admin_verify_audit: [],
  my_biluna_id: [],
  my_record_reports: [],
  report_record_mistake: ['p_about', 'p_details'],
  admin_record_reports: [],
  decide_record_report: ['p_id', 'p_status', 'p_note'],
  admin_service_switches: [],
  set_service_switch: ['p_service', 'p_suspended', 'p_reason'],
}
let replies: Record<string, { data?: unknown; error?: { message: string } | null }> = {}
const calls: { fn: string; args: Record<string, unknown> }[] = []
const client = {
  rpc: async (fn: string, args: Record<string, unknown> = {}) => {
    const expected = SIGNATURES[fn]
    if (!expected) throw new Error(`no such database function: ${fn}`)
    expect(Object.keys(args).sort()).toEqual([...expected].sort())
    calls.push({ fn, args })
    return { data: replies[fn]?.data ?? null, error: replies[fn]?.error ?? null }
  },
}
vi.mock('@/lib/health/chat-store', () => ({ db: async () => client }))

const S = await import('@/lib/security/store')

beforeEach(() => {
  replies = {}
  calls.length = 0
})

describe('IDs, reports and switches', () => {
  it('BiLuna ID', async () => {
    replies.my_biluna_id = { data: 'BL-0A1B2C3D4E' }
    expect(await S.myBilunaId()).toBe('BL-0A1B2C3D4E')
  })
  it('a report is sent; refusals become plain errors', async () => {
    replies.report_record_mistake = { data: 'id' }
    expect(await S.reportMistake('doctor_note', 'The note is wrong about my allergy.')).toEqual({ ok: true })
    replies.report_record_mistake = { error: { message: 'bad_details' } }
    expect(await S.reportMistake('doctor_note', 'short')).toEqual({ ok: false, error: 'badDetails' })
    replies.report_record_mistake = { error: { message: 'limit' } }
    expect(await S.reportMistake('doctor_note', 'x'.repeat(20))).toEqual({ ok: false, error: 'limit' })
  })
  it('reports and switches are shaped for the screen', async () => {
    replies.admin_record_reports = { data: [{ id: 'r', about: 'medicine', details: 'd', status: 'open', owner_note: null, created_at: 'c', decided_at: null, patient_name: 'Amina', biluna_id: 'BL-1' }] }
    expect((await S.adminRecordReports())?.[0]).toMatchObject({ about: 'medicine', patientName: 'Amina', bilunaId: 'BL-1', status: 'open' })
    replies.admin_service_switches = { data: [{ service: 'ai', suspended: true, reason: 'test', changed_at: 'x' }] }
    expect(await S.adminSwitches()).toEqual([{ service: 'ai', suspended: true, reason: 'test', changedAt: 'x' }])
    replies.set_service_switch = { error: { message: 'not_admin' } }
    expect(await S.setSwitch('ai', true, '')).toBe(false)
  })
})

describe('security store', () => {
  it('summary keeps only known kinds', async () => {
    replies.my_data_summary = { data: [{ kind: 'medicines', n: 3 }, { kind: 'secret_table', n: 9 }] }
    expect(await S.dataSummary()).toEqual([{ kind: 'medicines', n: 3 }])
  })
  it('history and sign-ins are shaped for the screen', async () => {
    replies.my_access_history = { data: [{ at: 't', action: 'doctor_opened', actor_role: 'doctor', actor_name: 'Dr. Rahman', by_me: false }] }
    expect(await S.accessHistory(5)).toEqual([{ at: 't', action: 'doctor_opened', role: 'doctor', name: 'Dr. Rahman', byMe: false }])
    expect(calls[0].args).toEqual({ p_limit: 5 })
    replies.my_sessions = { data: [{ id: 'x', signed_in_at: 'a', last_active: 'b', device: 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile', network: '1.2.x.x', two_step: true, current: true }] }
    expect((await S.signIns())[0]).toMatchObject({ device: 'Chrome · Android', twoStep: true, current: true })
  })
  it('a failed write is reported, never hidden', async () => {
    replies.log_my_action = { error: { message: 'boom' } }
    expect(await S.logMyAction('data_downloaded')).toBe(false)
    replies.end_my_session = { data: false }
    expect(await S.endSignIn('x')).toBe(false)
  })
  it('the owner’s audit reads; refused for others', async () => {
    replies.admin_audit_recent = { error: { message: 'not_admin' } }
    expect(await S.auditRecent()).toBeNull()
    replies.admin_audit_recent = { data: [{ id: 3, at: 't', actor_role: 'patient', action: 'access_refused', object_type: 'function', object_id: 'admin_doctors', subject_name: null, actor_name: 'Rafi', detail: { code: 'not_admin' } }] }
    expect((await S.auditRecent())?.[0]).toMatchObject({ objectId: 'admin_doctors', actorName: 'Rafi', detail: { code: 'not_admin' } })
    replies.admin_verify_audit = { data: [{ total: 12, broken_at: null }] }
    expect(await S.verifyAudit()).toEqual({ total: 12, brokenAt: null })
    replies.admin_verify_audit = { data: [{ total: 4, broken_at: 7 }] }
    expect(await S.verifyAudit()).toEqual({ total: 4, brokenAt: 7 })
  })
})
