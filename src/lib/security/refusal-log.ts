/**
 * When the database refuses a request (not signed in, not the admin, not this pharmacy…), the refusal undoes its own
 * database step, so it cannot write to the audit log itself. This wraps a database client so that, after any refused
 * call, BiLuna's server records it through log_refusal (0040). The person's request still fails exactly as before.
 */
export const REFUSAL_CODES = new Set(['not_allowed', 'not_admin', 'not_signed_in', 'not_pharmacist', 'not_pharmacy', 'not_helper', 'not_a_doctor', 'not_yourself'])

type Thenable = { then: (onFulfilled?: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) => unknown }
type RpcClient = { rpc: (fn: string, args?: Record<string, unknown>, options?: unknown) => unknown }

export function withRefusalLog<C>(given: C): C {
  const client = given as unknown as RpcClient
  const original = client.rpc.bind(client)
  client.rpc = (fn: string, args?: Record<string, unknown>, options?: unknown) => {
    const query = original(fn, args, options) as Thenable
    if (fn === 'log_refusal' || !query || typeof query.then !== 'function') return query
    const then = query.then.bind(query)
    query.then = (onFulfilled, onRejected) =>
      then(async (res) => {
        const code = (res as { error?: { message?: string } | null } | null)?.error?.message?.trim()
        if (code && REFUSAL_CODES.has(code)) {
          try {
            await (original('log_refusal', { p_function: fn, p_code: code }) as Promise<unknown>)
          } catch {
            // Never let recording a refusal break the page.
          }
        }
        return onFulfilled ? onFulfilled(res) : res
      }, onRejected)
    return query
  }
  return given
}
