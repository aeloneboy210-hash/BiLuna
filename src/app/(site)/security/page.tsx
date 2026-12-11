import type { Metadata } from 'next'
import { Card } from '@/components/ui/Card'
import { getDict } from '@/lib/i18n/server'

export const metadata: Metadata = { title: 'How BiLuna protects you' }

/** Public: what BiLuna does today to protect people's information, what is still to come, and how long it keeps things. */
export default async function SecurityPage() {
  const { dict } = await getDict()
  const t = dict.security
  const p = t.page
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">🔒 {p.title}</h1>
        <p className="text-body">{p.intro}</p>
        <p role="note" className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-ink">
          {t.beta}
        </p>
      </div>
      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-xl font-bold">✅ {p.doneTitle}</h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-body">
          {p.done.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </Card>
      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-xl font-bold">🕒 {p.laterTitle}</h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-body">
          {p.later.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </Card>
      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-xl font-bold">🗂️ {p.retentionTitle}</h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-body">
          {p.retention.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </Card>
      <Card className="flex flex-col gap-2 p-6">
        <h2 className="text-xl font-bold">{p.reportTitle}</h2>
        <p className="text-body">{p.report}</p>
      </Card>
    </div>
  )
}
