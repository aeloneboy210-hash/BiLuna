'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Lang } from '@/lib/i18n/lang'
import { speakable, speechPieces } from '@/lib/health/speech-text'

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null)

/** The phone's voices arrive a moment after the page loads; this keeps the list current. */
function subscribe(cb: () => void) {
  const s = synth()
  if (!s) return () => {}
  s.addEventListener('voiceschanged', cb)
  return () => s.removeEventListener('voiceschanged', cb)
}
let cached: SpeechSynthesisVoice[] = []
function voices(): SpeechSynthesisVoice[] {
  const list = synth()?.getVoices() ?? []
  // Same array back while nothing changed, so React does not re-render for nothing.
  if (list.length !== cached.length || list.some((v, i) => v !== cached[i])) cached = list
  return cached
}
const none: SpeechSynthesisVoice[] = []
const noop = () => () => {}

/** A Bangla voice for Bangla (Bangladesh first), an English one for English; Google's voices first, they sound best. */
export function pickVoice(list: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | null {
  const prefix = lang === 'bn' ? 'bn' : 'en'
  const fits = list.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(prefix))
  const rank = (v: SpeechSynthesisVoice) =>
    (lang === 'bn' ? (/bd/i.test(v.lang) ? 0 : 1) : /in|gb/i.test(v.lang) ? 0 : 1) * 2 + (/google/i.test(v.name) ? 0 : 1)
  return fits.sort((a, b) => rank(a) - rank(b))[0] ?? null
}

export type SpeakResult = 'ok' | 'noVoice' | 'unsupported'

/**
 * BiLuna reading its replies aloud with the phone's own voice (free, nothing leaves the phone). One reply at a
 * time; tapping again stops. With no voice for that language it says so rather than reading Bangla with an
 * English voice.
 */
export function useSpeech() {
  const list = useSyncExternalStore(subscribe, voices, () => none)
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const run = useRef(0)

  const stop = useCallback(() => {
    run.current++
    synth()?.cancel()
    setSpeakingId(null)
  }, [])

  // Leaving the chat stops BiLuna mid-sentence.
  useEffect(() => () => synth()?.cancel(), [])

  const speak = useCallback(
    (id: string, text: string, lang: Lang): SpeakResult => {
      const s = synth()
      if (!s) return 'unsupported'
      const voice = pickVoice(list.length ? list : s.getVoices(), lang)
      if (!voice) return 'noVoice'
      s.cancel()
      const mine = ++run.current
      const pieces = speechPieces(speakable(text, lang))
      setSpeakingId(id)
      pieces.forEach((piece, i) => {
        const u = new SpeechSynthesisUtterance(piece)
        u.voice = voice
        u.lang = voice.lang
        // A calm, gentle, unhurried way of speaking, like a caring nurse robot: a little slower and softer.
        u.rate = lang === 'bn' ? 0.85 : 0.82
        u.pitch = 0.95
        u.volume = 0.9
        if (i === pieces.length - 1) {
          u.onend = () => {
            if (run.current === mine) setSpeakingId(null)
          }
        }
        u.onerror = () => {
          if (run.current === mine) setSpeakingId(null)
        }
        s.speak(u)
      })
      return 'ok'
    },
    [list],
  )

  // Hidden on the server and first paint, then shown where the phone can speak: no hydration mismatch.
  const supported = useSyncExternalStore(noop, () => Boolean(synth()), () => false)
  return { speak, stop, speakingId, supported }
}
