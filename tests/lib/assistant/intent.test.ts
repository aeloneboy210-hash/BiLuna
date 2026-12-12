import { describe, expect, it } from 'vitest'
import { cardLead, cardTag, extractCard, intentRequest, looksLikeRequest, parseIntent, type Card } from '@/lib/assistant/intent'
import { dictionaries } from '@/lib/i18n/dictionaries'
import { handleSend, type SendDeps } from '@/lib/health/send'

describe('which messages sound like a request', () => {
  it('requests in English, Bangla and Banglish', () => {
    for (const m of [
      'what is the price of Napa 500?',
      'napa er dam koto',
      'নাপার দাম কত',
      'hospitals near Mirpur',
      'কাছের হাসপাতাল দেখান',
      'remind me to take Seclo 20 at 8am',
      'is Ace registered with DGDA',
      'any recall for Losectil?',
      'find research papers on dengue vaccines',
      'open the 3d body',
      'I need financial help for treatment',
      'who invented the telephone?',
    ])
      expect(looksLikeRequest(m), m).toBe(true)
  })
  it('health talk goes to the health chat as before', () => {
    for (const m of ['I have a headache since morning', 'আমার জ্বর আর কাশি', 'what causes chest pain?', 'why does my stomach hurt?', 'ok', 'thanks'])
      expect(looksLikeRequest(m), m).toBe(false)
  })
})

describe("reading the AI's routing", () => {
  it('keeps only what it needs, cleaned', () => {
    expect(parseIntent('{"tool":"price","medicine":" Napa 500 ","feature":null}')).toMatchObject({ tool: 'price', medicine: 'Napa 500' })
    expect(parseIntent('Sure! {"tool":"find_care","area":"Mirpur","kind":"clinic"}')).toMatchObject({ tool: 'find_care', area: 'Mirpur', kind: 'clinic' })
  })
  it('a reminder keeps the person’s dose words and only well-formed times', () => {
    const i = parseIntent('{"tool":"add_medicine","medicine":"Seclo 20","dose":"1 capsule before breakfast","times":["08:00","8am","25:00","08:00"]}')!
    expect(i).toMatchObject({ medicine: 'Seclo 20', dose: '1 capsule before breakfast', times: ['08:00'] })
  })
  it('refuses broken JSON, unknown tools and tools missing what they need', () => {
    expect(parseIntent('not json')).toBeNull()
    expect(parseIntent('{"tool":"delete_everything"}')).toBeNull()
    expect(parseIntent('{"tool":"price","medicine":""}')).toBeNull()
    expect(parseIntent('{"tool":"open","feature":"settings"}')).toBeNull()
    expect(parseIntent('{"tool":"ask_pharmacist","question":"hi"}')).toBeNull()
  })
  it('the instructions forbid guessing a dose and send health questions to the health chat', () => {
    const r = intentRequest('napa er dam koto')
    expect(r.system).toContain('Never guess a dose or a time')
    expect(r.system).toContain('any health question')
  })
})

describe('cards stored with a reply', () => {
  const card: Card = { kind: 'confirm_medicine', name: 'Seclo 20', dose: '', times: ['08:00'] }
  it('go in and come back out unchanged, leaving the words', () => {
    const body = `${cardLead(card, 'en')}\n${cardTag(card)}`
    expect(extractCard(body)).toEqual({ text: cardLead(card, 'en'), card })
  })
  it('a reply without a card, or a broken card, is just words', () => {
    expect(extractCard('hello')).toEqual({ text: 'hello', card: null })
    expect(extractCard('a [[card]]{oops[[/card]] b').card).toBeNull()
  })
  it('every card kind has a lead line in both languages, and words in both dictionaries', () => {
    for (const lang of ['en', 'bn'] as const) {
      expect(cardLead({ kind: 'help' }, lang).length).toBeGreaterThan(3)
      expect(cardLead({ kind: 'doses', rows: [], next: null }, lang).length).toBeGreaterThan(3)
    }
    const keys = (o: unknown, p = ''): string[] =>
      o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [`${p}${k}`] : keys(v, `${p}${k}.`))) : []
    expect(keys(dictionaries.bn.assistant).sort()).toEqual(keys(dictionaries.en.assistant).sort())
    expect(keys(dictionaries.bn.frame).sort()).toEqual(keys(dictionaries.en.frame).sort())
    expect(JSON.stringify(dictionaries.bn.assistant) + JSON.stringify(dictionaries.bn.frame)).not.toMatch(/তুমি|তোমার/)
  })
})

describe('the chat sends a request to its feature first', () => {
  const deps = (route: SendDeps['route'], asked: string[]) => {
    const saved: { author: string; body: string }[] = []
    const d: SendDeps = {
      createConversation: async () => 'c1',
      addMessage: async (_c, author, body) => {
        saved.push({ author, body })
        return { ok: true, id: `m${saved.length}` }
      },
      loadHistory: async () => [],
      loadProfile: async () => null,
      ask: async () => {
        asked.push('health')
        return { ok: true, text: 'health answer', kind: 'answer' } as never
      },
      logEvent: async () => {},
      route,
    }
    return { d, saved }
  }
  it('a routed request is answered by the feature; the health AI is not asked', async () => {
    const asked: string[] = []
    const { d, saved } = deps(async () => 'Prices for Napa:\n[[card]]{"kind":"help"}[[/card]]', asked)
    const r = await handleSend({ conversationId: null, text: 'napa er dam koto' }, d)
    expect(r.ok && r.reply.body).toContain('[[card]]')
    expect(asked).toEqual([])
    expect(saved.map((x) => x.author)).toEqual(['patient', 'biluna'])
  })
  it('when the feature has nothing (or fails), the health chat answers as before', async () => {
    const asked: string[] = []
    const { d } = deps(async () => {
      throw new Error('down')
    }, asked)
    const r = await handleSend({ conversationId: null, text: 'hospitals near Mirpur' }, d)
    expect(r.ok && r.reply.body).toBe('health answer')
    expect(asked).toEqual(['health'])
  })
})

import { typedLang } from '@/lib/health/lang-detect'
describe('Banglish requests get Bangla', () => {
  it('"napa er dam koto" and "kache hospital dekhao" are Bangla', () => {
    expect(typedLang('napa er dam koto')).toBe('bn')
    expect(typedLang('kache hospital dekhao')).toBe('bn')
    expect(typedLang('what is the price of napa')).toBe('en')
  })
})
