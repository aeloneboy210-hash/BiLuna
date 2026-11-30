import type { Lang } from '@/lib/i18n/lang'

/** About one minute of compressed speech; longer recordings are refused before they reach the AI. */
export const MAX_AUDIO_BASE64 = 1_500_000
export const MAX_RECORD_SECONDS = 60

export type VoiceError = 'tooLong' | 'badAudio' | 'limit' | 'busy' | 'error' | 'empty'
export type VoiceResult = { ok: true; text: string } | { ok: false; error: VoiceError }

const AUDIO_TYPE = /^audio\/(?:webm|ogg|mp4|mpeg|wav|x-wav|aac|m4a)(?:;.*)?$/i
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

/** Checks a recording sent for the Whisper backup: an audio type, real base64, and not too long. */
export function checkAudio(input: { mediaType?: unknown; data?: unknown; lang?: unknown }):
  | { ok: true; data: string; lang: Lang }
  | { ok: false; error: 'tooLong' | 'badAudio' } {
  const { mediaType, data, lang } = input
  if (typeof mediaType !== 'string' || !AUDIO_TYPE.test(mediaType)) return { ok: false, error: 'badAudio' }
  if (typeof data !== 'string' || !data) return { ok: false, error: 'badAudio' }
  if (data.length > MAX_AUDIO_BASE64) return { ok: false, error: 'tooLong' }
  if (!BASE64.test(data)) return { ok: false, error: 'badAudio' }
  return { ok: true, data, lang: lang === 'en' ? 'en' : 'bn' }
}

/** Speech-recognition language codes for the browser's own recogniser. */
export const SPEECH_LOCALE: Record<Lang, string> = { bn: 'bn-BD', en: 'en-US' }
