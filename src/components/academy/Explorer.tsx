'use client'

import { useContext, useState } from 'react'
import { Icon } from '@/components/ui/Icon'
import type { AiFail, ExploreResult } from '@/lib/academy/core'
import type { Level } from '@/lib/academy/logic'
import type { Lang } from '@/lib/i18n/lang'
import type { Item } from '@/lib/academy/workspace'
import { AiTag, card, chip, Failure, Sources, type DangerT, type T } from './common'
import { AcademyHandlersContext, fieldClass, primarySmall, secondarySmall } from './handlers'

const KIND_CLASS = {
  established: 'border-ok/40 bg-ok/10 text-ink',
  theory: 'border-brand/40 bg-tint text-ink',
  debated: 'border-warn/50 bg-warn/10 text-ink',
  speculation: 'border-line bg-ground text-body',
} as const

type Ok = Extract<ExploreResult, { ok: true }>

/** Curiosity Explorer: any topic, explained at the chosen level, each part marked by how settled it is. */
export function Explorer({
  t,
  danger,
  lang,
  level,
  onDiscoveries,
}: {
  t: T
  danger: DangerT
  lang: Lang
  level: Level
  onDiscoveries: (items: Item[]) => void
}) {
  const h = useContext(AcademyHandlersContext)
  const [topic, setTopic] = useState('')
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState<AiFail | null>(null)
  const [result, setResult] = useState<Ok | null>(null)
  const [saved, setSaved] = useState<'idle' | 'saved' | 'failed'>('idle')

  const run = async (ask: string, context: string | null) => {
    if (busy) return
    setBusy(true)
    setFail(null)
    setSaved('idle')
    const r = await h.explore(ask, level, context, lang).catch(() => ({ ok: false, error: 'error' }) as AiFail)
    setBusy(false)
    if (r.ok) {
      setResult(r)
      if (context) setTopic(ask)
      document.getElementById('explore-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else setFail(r)
  }

  const save = async () => {
    if (!result) return
    const e = result.explore
    const body = e.parts.map((p) => p.text).join('\n\n')
    const r = await h.saveDiscovery(e.title || topic, body, result.sources[0]?.url ?? null).catch(() => null)
    if (r?.ok) {
      onDiscoveries(r.items)
      setSaved('saved')
    } else setSaved('failed')
  }

  const e = result?.explore
  return (
    <section aria-labelledby="explore-title" className={card}>
      <div className="flex flex-col gap-1">
        <h2 id="explore-title" className="text-xl font-bold">
          {t.explore.title}
        </h2>
        <p className="text-sm text-body">{t.explore.intro}</p>
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(ev) => {
          ev.preventDefault()
          void run(topic, null)
        }}
      >
        <label className="sr-only" htmlFor="explore-topic">
          {t.explore.label}
        </label>
        <input
          id="explore-topic"
          className={fieldClass}
          value={topic}
          maxLength={300}
          placeholder={t.explore.placeholder}
          onChange={(ev) => setTopic(ev.target.value)}
        />
        <button type="submit" className={`${primarySmall} shrink-0`} disabled={busy}>
          <Icon name="search" className="h-4 w-4" />
          {busy ? t.working : t.explore.go}
        </button>
      </form>
      <Failure t={t} danger={danger} fail={fail} />

      {result && e ? (
        <div id="explore-result" className="flex scroll-mt-24 flex-col gap-4" aria-busy={busy}>
          <h3 className="text-2xl font-bold">{e.title || topic}</h3>
          <AiTag t={t} />
          {result.sources.length === 0 ? <p className="text-sm font-semibold text-ink">{t.explore.noSources}</p> : null}
          <ol className="flex flex-col gap-3">
            {e.parts.map((p, i) => (
              <li key={i} className={`flex flex-col gap-2 rounded-xl border p-4 ${KIND_CLASS[p.kind]}`}>
                <span className="text-xs font-bold tracking-wide uppercase">{t.explore.kinds[p.kind]}</span>
                <p className="leading-relaxed whitespace-pre-line">{p.text}</p>
                <span className="text-xs text-body">
                  {p.sources.length
                    ? `${t.explore.fromSource}: ${p.sources.map((n) => `[${n}] ${result.sources[n - 1]?.title ?? ''}`).join(', ')}`
                    : t.explore.noSource}
                </span>
              </li>
            ))}
          </ol>
          <Sources t={t} pages={result.sources} />
          {e.connections.length ? (
            <div className="flex flex-col gap-1.5">
              <h4 className="text-sm font-bold">{t.explore.connections}</h4>
              <ul className="list-disc pl-5 text-sm text-body">
                {e.connections.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {e.related.length ? (
            <div className="flex flex-col gap-2">
              <h4 className="text-sm font-bold">{t.explore.related}</h4>
              <div className="flex flex-wrap gap-2">
                {e.related.map((r) => (
                  <button key={r} type="button" className={chip} disabled={busy} onClick={() => void run(r, e.title || topic)}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {e.next.length ? (
            <div className="flex flex-col gap-2">
              <h4 className="text-sm font-bold">{t.explore.next}</h4>
              <div className="flex flex-col gap-2">
                {e.next.map((q) => (
                  <button key={q} type="button" className={`${chip} py-2`} disabled={busy} onClick={() => void run(q, e.title || topic)}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={secondarySmall} onClick={() => void save()} disabled={saved === 'saved'}>
              <Icon name="sparkles" className="h-4 w-4" />
              {t.explore.save}
            </button>
            {saved === 'saved' ? <span className="text-sm font-semibold text-ok">{t.explore.saved}</span> : null}
            {saved === 'failed' ? <span className="text-sm text-danger">{t.workspace.errors.failed}</span> : null}
          </div>
          <p className="text-xs text-body">{t.health}</p>
        </div>
      ) : null}
    </section>
  )
}
