/**
 * The doctor–patient conversation under a shared summary: pure rules shared by the store, the screens and the tests.
 * The database (0018_share_messages.sql) is the real guard: who may write, whose summary it is, and the limits.
 */

export type Sender = 'patient' | 'doctor'
export type ChatMessage = { id: number; sender: Sender; body: string; at: string }
export type LastMessage = { sender: Sender; at: string } | null
export type MessageError = 'limit' | 'stopped' | 'failed'

/** Same as the database's limit. */
export const MESSAGE_MAX = 1000

export function cleanMessage(body: unknown): string | null {
  if (typeof body !== 'string') return null
  const text = body.trim()
  return text.length > 0 && text.length <= MESSAGE_MAX ? text : null
}

/** The database's refusals, as the message to show. A refused write after sharing stopped is a row-level policy. */
export function messageError(message: string | undefined): MessageError {
  if (!message) return 'failed'
  if (message.includes('message_limit')) return 'limit'
  if (message.includes('row-level security') || message.includes('not_allowed')) return 'stopped'
  return 'failed'
}

/**
 * Adds messages from a refresh to what is on screen: each saved message once, in time order. With dropPending, the
 * messages still waiting to send (negative ids) are dropped because the refresh brings their saved copies.
 */
export function mergeMessages(current: readonly ChatMessage[], incoming: readonly ChatMessage[], opts?: { dropPending?: boolean }) {
  const byId = new Map<number, ChatMessage>()
  for (const x of current) if (!(opts?.dropPending && x.id < 0)) byId.set(x.id, x)
  for (const x of incoming) byId.set(x.id, x)
  return [...byId.values()].sort((a, b) => a.at.localeCompare(b.at) || a.id - b.id)
}

export function lastOf(messages: readonly ChatMessage[]): LastMessage {
  const last = messages.at(-1)
  return last ? { sender: last.sender, at: last.at } : null
}

/** On the doctor home, a conversation waits for the doctor when nobody has written yet or the patient wrote last. */
export function needsReply(last: LastMessage): boolean {
  return !last || last.sender === 'patient'
}
