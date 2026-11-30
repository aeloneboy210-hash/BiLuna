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

const fitsLang = (v: SpeechSynthesisVoice, lang: Lang) =>
  v.lang.toLowerCase().replace('_', '-').startsWith(lang === 'bn' ? 'bn' : 'en')

/** The owner's picked English voices, in order: Google US English (Chrome, Android), then Microsoft Mark (Edge, Windows). */
const FAVOURITE_EN = [/^google us english/i, /microsoft mark\b/i]

/**
 * How natural a voice sounds, best first. English: the owner's two picks on top, then the neural "Natural" /
 * "Online" voices, then other Google voices, then the rest; the old desktop voices (David, Zira, Hazel) last.
 * Bangla: Bangladesh Bangla before Indian Bangla.
 */
function quality(v: SpeechSynthesisVoice, lang: Lang): number {
  const name = v.name
  if (lang === 'en') {
    const fav = FAVOURITE_EN.findIndex((re) => re.test(name))
    if (fav >= 0) return -10 + fav
  }
  let score = /natural|neural|online|premium|enhanced/i.test(name) ? 0 : /google/i.test(name) ? 10 : 20
  if (/\b(david|zira|mark|hazel|george|susan|heera|ravi)\b/i.test(name) && !/online|natural/i.test(name)) score += 10
  if (lang === 'bn' && !/bd/i.test(v.lang)) score += 1
  if (lang === 'en' && !/in|gb|us/i.test(v.lang)) score += 1
  return score
}

/** The voices for one language, nicest first. */
export function voicesFor(list: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice[] {
  return list.filter((v) => fitsLang(v, lang)).sort((a, b) => quality(a, lang) - quality(b, lang))
}

/** The voice the patient chose on this device, if it is still there; otherwise the nicest one. */
export function pickVoice(list: SpeechSynthesisVoice[], lang: Lang, chosen?: string | null): SpeechSynthesisVoice | null {
  const options = voicesFor(list, lang)
  return options.find((v) => v.voiceURI === chosen) ?? options[0] ?? null
}

const CHOSEN_KEY = (lang: Lang) => `biluna-voice-${lang}`
const chosenListeners = new Set<() => void>()
function readChosen(lang: Lang): string | null {
  try {
    return window.localStorage.getItem(CHOSEN_KEY(lang))
  } catch {
    return null
  }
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
      const voice = pickVoice(list.length ? list : s.getVoices(), lang, readChosen(lang))
      if (!voice) return 'noVoice'
      s.cancel()
      const mine = ++run.current
      const pieces = speechPieces(speakable(text, lang))
      setSpeakingId(id)
      pieces.forEach((piece, i) => {
        const u = new SpeechSynthesisUtterance(piece)
        u.voice = voice
        u.lang = voice.lang
        // A little unhurried, but the voice's own pitch: changing it makes voices sound more robotic.
        u.rate = 0.95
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
  const chosenVersion = useSyncExternalStore(
    (cb) => {
      chosenListeners.add(cb)
      return () => chosenListeners.delete(cb)
    },
    () => `${readChosen('bn')}|${readChosen('en')}`,
    () => '',
  )
  /** Every voice for a language with the one in use, for the voice chooser. */
  const voiceChoice = (lang: Lang) => {
    const options = voicesFor(list, lang)
    const current = chosenVersion !== null ? pickVoice(list, lang, readChosen(lang)) : null
    return { options, current: current?.voiceURI ?? null }
  }
  const chooseVoice = (lang: Lang, uri: string) => {
    try {
      window.localStorage.setItem(CHOSEN_KEY(lang), uri)
    } catch {}
    chosenListeners.forEach((cb) => cb())
  }

  return { speak, stop, speakingId, supported, voiceChoice, chooseVoice }
}
