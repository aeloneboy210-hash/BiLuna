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
    replies.admin_verify_audit = { data: [{ total: 12, broken_at: null }] }
    expect(await S.verifyAudit()).toEqual({ total: 12, brokenAt: null })
    replies.admin_verify_audit = { data: [{ total: 4, broken_at: 7 }] }
    expect(await S.verifyAudit()).toEqual({ total: 4, brokenAt: 7 })
  })
})
