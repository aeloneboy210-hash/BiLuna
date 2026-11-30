import { afterEach, beforeEach, describe, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { BusyError, cloudflareGenerate, toCloudflareMessages } from '@/lib/ai/cloudflare'

test('instructions go first as the system message, then the chat in order', () => {
  const m = toCloudflareMessages('RULES', [
    { role: 'user', content: 'hi' },
    { role: 'assistant', content: 'hello' },
  ])
  expect(m).toEqual([
    { role: 'system', content: 'RULES' },
    { role: 'user', content: 'hi' },
    { role: 'assistant', content: 'hello' },
  ])
})

test('a photo goes as an image; a PDF becomes a note asking for a photo, never guessed', () => {
  const [, msg] = toCloudflareMessages('R', [
    {
      role: 'user',
      content: [
        { type: 'text', text: 'my report' },
        { type: 'file', data: 'AAAA', mediaType: 'image/jpeg', filename: 'a.jpg' },
        { type: 'file', data: 'BBBB', mediaType: 'application/pdf', filename: 'b.pdf' },
      ],
    },
  ])
  const parts = msg.content as { type: string; text?: string; image_url?: { url: string } }[]
  expect(parts[0]).toEqual({ type: 'text', text: 'my report' })
  expect(parts[1]).toEqual({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,AAAA' } })
  expect(parts[2].type).toBe('text')
  expect(parts[2].text).toMatch(/PDF/)
  expect(parts[2].text).toMatch(/photo/)
})

describe('cloudflareGenerate when Cloudflare is slow', () => {
  const ok = () => new Response(JSON.stringify({ choices: [{ message: { content: 'Hello' } }] }), { status: 200 })
  const timeout = () => Promise.reject(Object.assign(new Error('timed out'), { name: 'TimeoutError' }))
  beforeEach(() => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'acc')
    vi.stubEnv('CLOUDFLARE_AI_TOKEN', 'tok')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  test('a slow first try is tried once more', async () => {
    const f = vi.fn().mockImplementationOnce(timeout).mockResolvedValueOnce(ok())
    vi.stubGlobal('fetch', f)
    await expect(cloudflareGenerate({ instructions: 'x', messages: [{ role: 'user', content: 'hi' }] })).resolves.toEqual({ text: 'Hello' })
    expect(f).toHaveBeenCalledTimes(2)
  })

  test('a server hiccup (5xx) is tried once more too', async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 502 })).mockResolvedValueOnce(ok())
    vi.stubGlobal('fetch', f)
    await expect(cloudflareGenerate({ instructions: 'x', messages: [{ role: 'user', content: 'hi' }] })).resolves.toEqual({ text: 'Hello' })
  })

  test('slow twice means busy (the calm "try again in a minute" message), not "something went wrong"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(timeout))
    await expect(cloudflareGenerate({ instructions: 'x', messages: [{ role: 'user', content: 'hi' }] })).rejects.toBeInstanceOf(BusyError)
  })
})
