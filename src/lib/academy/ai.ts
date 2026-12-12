import 'server-only'
import { CLOUDFLARE_MODEL, cloudflareChat, cloudflareReady } from '@/lib/ai/cloudflare'

/** One Academy request to the AI. A slow moment or server hiccup gets one more try; a full allowance is "busy". */
export type AskAi = (system: string, user: string) => Promise<{ ok: true; text: string } | { ok: false; error: 'busy' | 'error' }>

export const askAi: AskAi = async (system, user) => {
  if (!cloudflareReady()) return { ok: false, error: 'error' }
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await cloudflareChat(CLOUDFLARE_MODEL, system, user)
    if (r.ok && r.text.trim()) return { ok: true, text: r.text }
    if (!r.ok && (r.error.startsWith('429') || r.error === 'suspended')) return { ok: false, error: 'busy' }
    if (!r.ok && /^4\d\d/.test(r.error)) return { ok: false, error: 'error' }
  }
  return { ok: false, error: 'busy' }
}
