import { redirect } from 'next/navigation'

/** The chat moved to the Patient Portal's first page; old links (and saved chats) still work. */
export default async function HealthPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const keep = new URLSearchParams()
  for (const key of ['c', 'q', 'f']) {
    const value = params[key]
    if (typeof value === 'string') keep.set(key, value)
  }
  const query = keep.toString()
  redirect(query ? `/patient?${query}` : '/patient')
}
