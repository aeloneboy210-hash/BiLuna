import { expect, test } from 'vitest'
import { checkAudio, MAX_AUDIO_BASE64 } from '@/lib/health/voice'

test('accepts a short recording from the browser', () => {
  expect(checkAudio({ mediaType: 'audio/webm;codecs=opus', data: 'GkXfo59ChoEBQveBAULygQRC84EIQoKE', lang: 'bn' })).toEqual({
    ok: true,
    data: 'GkXfo59ChoEBQveBAULygQRC84EIQoKE',
    lang: 'bn',
  })
  expect(checkAudio({ mediaType: 'audio/mp4', data: 'AAAA', lang: 'en' })).toMatchObject({ ok: true, lang: 'en' })
})

test('Bangla is the default voice language', () => {
  expect(checkAudio({ mediaType: 'audio/ogg', data: 'AAAA' })).toMatchObject({ ok: true, lang: 'bn' })
})

test.each([
  [{ mediaType: 'image/png', data: 'AAAA' }, 'badAudio'],
  [{ mediaType: 'audio/webm', data: '' }, 'badAudio'],
  [{ mediaType: 'audio/webm', data: 'not base64!' }, 'badAudio'],
  [{ mediaType: 'audio/webm', data: 123 }, 'badAudio'],
  [{ mediaType: 'audio/webm', data: 'A'.repeat(MAX_AUDIO_BASE64 + 4) }, 'tooLong'],
])('refuses %o', (input, error) => {
  expect(checkAudio(input)).toEqual({ ok: false, error })
})
