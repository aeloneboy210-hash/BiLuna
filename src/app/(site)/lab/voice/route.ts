import { NextResponse } from 'next/server'
import { labAllowed } from '@/lib/ai/lab-allowed'
import { cloudflareTranscribe } from '@/lib/ai/cloudflare'

export const maxDuration = 60

/**
 * Preview-only check of the voice backup: public Common Voice clips (Bangla and English) go through Whisper on
 * Cloudflare, so the result can be compared with what the speaker said. Closed on the live site.
 */
const CLIPS = [
  { lang: 'bn' as const, url: 'https://huggingface.co/bangla-speech-processing/BanglaASR/resolve/main/mp3/common_voice_bn_31515636.mp3' },
  { lang: 'bn' as const, url: 'https://huggingface.co/bangla-speech-processing/BanglaASR/resolve/main/mp3/common_voice_bn_31549899.mp3' },
  { lang: 'bn' as const, url: 'https://huggingface.co/bangla-speech-processing/BanglaASR/resolve/main/mp3/common_voice_bn_31617644.mp3' },
]

export async function GET() {
  if (!labAllowed()) return new NextResponse('Not found', { status: 404 })
  const results = []
  for (const clip of CLIPS) {
    try {
      const audio = await fetch(clip.url, { signal: AbortSignal.timeout(15_000) })
      if (!audio.ok) {
        results.push({ url: clip.url, error: `download ${audio.status}` })
        continue
      }
      const data = Buffer.from(await audio.arrayBuffer()).toString('base64')
      const started = Date.now()
      const text = await cloudflareTranscribe(data, clip.lang)
      results.push({ url: clip.url, lang: clip.lang, s: (Date.now() - started) / 1000, text })
    } catch (e) {
      results.push({ url: clip.url, error: String(e) })
    }
  }
  return NextResponse.json({ results })
}
