import { describe, expect, it } from 'vitest'
import { cleanCode, describeDevice, IDLE_LIMIT_MS, MY_ACTIONS, SUMMARY_KINDS } from '@/lib/security/logic'
import { dictionaries } from '@/lib/i18n/dictionaries'

describe('device names', () => {
  it.each([
    ['Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36', 'Chrome · Android'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', 'Safari · iPhone/iPad'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0', 'Edge · Windows'],
    ['Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0 Mobile Safari/537.36', 'Samsung Internet · Android'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0', 'Firefox · Linux'],
    ['', 'Unknown device'],
  ])('%s → %s', (ua, name) => expect(describeDevice(ua)).toBe(name))
})

describe('authenticator codes', () => {
  it('accepts 6 digits, with spaces or in Bangla digits', () => {
    expect(cleanCode('123456')).toBe('123456')
    expect(cleanCode(' 123 456 ')).toBe('123456')
    expect(cleanCode('১২৩৪৫৬')).toBe('123456')
  })
  it('refuses anything else', () => {
    expect(cleanCode('12345')).toBeNull()
    expect(cleanCode('abcdef')).toBeNull()
    expect(cleanCode(123456)).toBeNull()
  })
})

describe('words', () => {
  it('every summary kind and own action has words in both languages', () => {
    for (const lang of ['en', 'bn'] as const) {
      const t = dictionaries[lang].security
      for (const k of SUMMARY_KINDS) expect(t.keeps.kinds[k], `${lang} ${k}`).toBeTruthy()
      for (const a of MY_ACTIONS) expect(t.history.actions[a], `${lang} ${a}`).toBeTruthy()
    }
  })
  it('every history action written by the database has words in both languages', () => {
    const fromDb = [
      'sharing_on', 'sharing_off', 'doctor_opened', 'doctor_noted', 'pharmacist_replied', 'pharmacy_answered', 'pharmacy_ready',
      'pharmacy_collected', 'pharmacy_declined', 'request_cancelled', 'helper_invited', 'helper_accepted', 'helper_viewed',
      'helper_removed', 'ai_used_profile', 'profile_consent_on', 'profile_consent_off', 'profile_profile_deleted', 'admin_approved',
      'admin_rejected', 'signed_out_device',
    ]
    for (const lang of ['en', 'bn'] as const) for (const a of fromDb) expect(dictionaries[lang].security.history.actions[a], `${lang} ${a}`).toBeTruthy()
  })
  it('signs out after 2 hours idle', () => expect(IDLE_LIMIT_MS).toBe(7_200_000))
  it('the public page never claims legal compliance', () => {
    for (const lang of ['en', 'bn'] as const) {
      const p = dictionaries[lang].security.page
      expect([...p.done].join(' ')).not.toMatch(/complian|সম্মতি পূরণ/i)
    }
    expect(dictionaries.en.security.page.later.join(' ')).toMatch(/does not claim legal compliance/)
  })
})
