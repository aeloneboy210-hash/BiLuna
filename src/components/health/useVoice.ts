'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Lang } from '@/lib/i18n/lang'
import { MAX_RECORD_SECONDS, SPEECH_LOCALE, type VoiceResult } from '@/lib/health/voice'

export type VoiceStatus = 'idle' | 'listening' | 'recording' | 'working'
export type VoiceProblem = 'blocked' | 'noSpeech' | 'unsupported' | 'tooLong' | 'limit' | 'busy' | 'error' | null

/* The browser's own speech recogniser (Chrome, Edge, Safari, Samsung Internet). Not in TypeScript's DOM types. */
type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
type RecognitionCtor = new () => Recognition

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const noop = () => () => {}

/** The voice language chosen on this phone, kept across visits. */
const VOICE_KEY = 'biluna-voice-lang'
const voiceListeners = new Set<() => void>()
export function useSavedVoiceLang(fallback: Lang): [Lang, (l: Lang) => void] {
  const saved = useSyncExternalStore(
    (cb) => {
      voiceListeners.add(cb)
      return () => voiceListeners.delete(cb)
    },
    () => {
      try {
        const v = window.localStorage.getItem(VOICE_KEY)
        return v === 'bn' || v === 'en' ? v : null
      } catch {
        return null
      }
    },
    () => null,
  )
  const choose = (l: Lang) => {
    try {
      window.localStorage.setItem(VOICE_KEY, l)
    } catch {}
    voiceListeners.forEach((cb) => cb())
  }
  return [saved ?? fallback, choose]
}

const canRecord = () =>
  typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

/**
 * Speaking into the message box. First choice: the browser's own recogniser, which on Android Chrome is
 * Google's and understands Bangla well; the words appear while the patient speaks. Backup: record up to a
 * minute and let Whisper on Cloudflare turn it into text. Either way the patient sees the words and sends
 * them; nothing is sent by voice alone.
 */
export function useVoice({
  lang,
  current,
  onText,
  transcribe,
}: {
  lang: Lang
  /** The message box text when speaking starts; spoken words are added after it. */
  current: () => string
  onText: (text: string) => void
  transcribe: (input: { mediaType: string; data: string; lang: Lang }) => Promise<VoiceResult>
}) {
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const [problem, setProblem] = useState<VoiceProblem>(null)
  const recognition = useRef<Recognition | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Same answer on the server and on first paint (true), then the real one: no hydration mismatch.
  const supported = useSyncExternalStore(
    noop,
    () => Boolean(recognitionCtor()) || canRecord(),
    () => true,
  )

  const join = (before: string, spoken: string) => {
    const words = spoken.replace(/\s+/g, ' ').trim()
    if (!words) return before
    return before.trim() ? `${before.trimEnd()} ${words}` : words
  }

  const stop = useCallback(() => {
    recognition.current?.stop()
    if (recorder.current?.state === 'recording') recorder.current.stop()
    if (timer.current) clearTimeout(timer.current)
  }, [])

  // Leaving the page stops listening and lets go of the microphone.
  useEffect(
    () => () => {
      recognition.current?.abort()
      if (recorder.current?.state === 'recording') recorder.current.stop()
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const listenWithBrowser = (Ctor: RecognitionCtor) => {
    const before = current()
    const rec = new Ctor()
    rec.lang = SPEECH_LOCALE[lang]
    rec.interimResults = true
    rec.continuous = true
    let finalText = ''
    let heard = false
    rec.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) finalText += ` ${r[0].transcript}`
        else interim += ` ${r[0].transcript}`
      }
      heard = heard || Boolean((finalText + interim).trim())
      onText(join(before, finalText + interim))
    }
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setProblem('blocked')
      else if (e.error === 'no-speech') setProblem('noSpeech')
      else if (e.error !== 'aborted') setProblem('error')
    }
    rec.onend = () => {
      recognition.current = null
      if (timer.current) clearTimeout(timer.current)
      onText(join(before, finalText))
      setStatus('idle')
      if (!heard) setProblem((p) => p ?? 'noSpeech')
    }
    recognition.current = rec
    setStatus('listening')
    rec.start()
    timer.current = setTimeout(() => rec.stop(), MAX_RECORD_SECONDS * 1000)
  }

  const recordForWhisper = async () => {
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setProblem('blocked')
      return
    }
    const before = current()
    const rec = new MediaRecorder(stream)
    const chunks: Blob[] = []
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data)
    }
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop())
      recorder.current = null
      if (timer.current) clearTimeout(timer.current)
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' })
      if (!blob.size) {
        setStatus('idle')
        setProblem('noSpeech')
        return
      }
      setStatus('working')
      try {
        const result = await transcribe({ mediaType: blob.type.split(';')[0], data: await toBase64(blob), lang })
        if (result.ok) onText(join(before, result.text))
        else setProblem(result.error === 'empty' ? 'noSpeech' : result.error === 'badAudio' ? 'error' : result.error)
      } catch {
        setProblem('error')
      } finally {
        setStatus('idle')
      }
    }
    recorder.current = rec
    setStatus('recording')
    rec.start()
    timer.current = setTimeout(() => rec.stop(), MAX_RECORD_SECONDS * 1000)
  }

  const start = () => {
    setProblem(null)
    const Ctor = recognitionCtor()
    if (Ctor) listenWithBrowser(Ctor)
    else if (canRecord()) void recordForWhisper()
    else setProblem('unsupported')
  }

  /** One button: starts listening, or stops and keeps what was heard. */
  const toggle = () => (status === 'listening' || status === 'recording' ? stop() : status === 'idle' ? start() : undefined)

  return { status, problem, supported, toggle, stop, clearProblem: () => setProblem(null) }
}
