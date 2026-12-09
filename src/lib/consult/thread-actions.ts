'use server'

import { requireSignedIn } from '@/lib/auth/require-portal'
import { sendMessage, threadFor } from './store'
import type { ChatMessage, MessageError } from './thread'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * The doctor–patient conversation, for both sides. Who is writing, and whether they may, is decided by the
 * database (0018_share_messages.sql), never by these actions.
 */
export async function sendThreadMessage(input: {
  summaryId: string
  doctorId: string
  body: string
}): Promise<{ ok: true; message: ChatMessage } | { ok: false; error: MessageError }> {
  const session = await requireSignedIn()
  if (session.isDemo || !UUID.test(String(input.summaryId)) || !UUID.test(String(input.doctorId))) return { ok: false, error: 'failed' }
  return sendMessage(input.summaryId, input.doctorId, input.body)
}

/** The conversation as it is now, for the screen's regular refresh. Null when it cannot be read any more. */
export async function loadThread(input: { summaryId: string; doctorId: string }): Promise<ChatMessage[] | null> {
  await requireSignedIn()
  if (!UUID.test(String(input.summaryId)) || !UUID.test(String(input.doctorId))) return null
  return threadFor(input.summaryId, input.doctorId).catch(() => null)
}
