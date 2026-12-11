import Link from 'next/link'
import { CardReviewForm } from '@/components/doctor/DoctorForms'
import { Card } from '@/components/ui/Card'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import { localDigits, type Lang } from '@/lib/i18n/lang'
import { CATALOG, type CardId } from '@/lib/knowledge/catalog'
import { CONTENT } from '@/lib/knowledge/content'
import type { ReviewState } from '@/lib/knowledge/version'

const pill: Record<ReviewState, string> = {
  todo: 'bg-soft text-brand',
  ok: 'bg-ok/15 text-ok',
  change: 'bg-warn/15 text-warn',
  updated: 'bg-warn/15 text-warn',
}
const mark: Record<ReviewState, string> = { todo: '○', ok: '✓', change: '✎', updated: '↻' }

/** One guideline card at a time, with progress, big answer buttons and a small list of every card underneath. */
export function CardReviewer({
  t,
  lang,
  order,
  states,
  checkedByAnyone,
  current,
  startNote,
  skipTo,
  answered,
  base = '/doctor/knowledge',
}: {
  t: Dictionary['doctor']['cards']
  lang: Lang
  order: CardId[]
  states: Record<CardId, ReviewState>
  checkedByAnyone: Record<CardId, boolean>
  current: CardId | null
  startNote: string | null
  skipTo: CardId | null
  answered: number
  /** Where the card links go (the preview test page uses its own address). */
  base?: string
}) {
  const meta = current ? CATALOG.find((c) => c.id === current)! : null
  const waiting = (id: CardId) => states[id] === 'todo' || states[id] === 'updated'
  const pct = Math.round((answered / order.length) * 100)
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <p className="flex justify-between text-sm font-semibold text-ink">
          <span>{localDigits(t.answered.replace('{n}', String(answered)).replace('{m}', String(order.length)), lang)}</span>
          {current ? (
            <span className="text-muted">
              {localDigits(t.cardOf.replace('{n}', String(order.indexOf(current) + 1)).replace('{m}', String(order.length)), lang)}
            </span>
          ) : null}
        </p>
        <div
          className="h-2 overflow-hidden rounded-full bg-soft"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={order.length}
          aria-valuenow={answered}
        >
          <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {current && meta ? (
        <Card className="flex flex-col gap-4 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-bold text-ink">{meta.title[lang]}</h2>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${pill[states[current]]}`}>{t[states[current]]}</span>
          </div>
          {checkedByAnyone[current] && waiting(current) ? <p className="text-sm text-muted">{t.othersChecked}</p> : null}
          <ul lang="en" className="flex flex-col gap-2.5">
            {CONTENT[current].facts
              .split('\n')
              .map((line) => line.replace(/^-\s*/, '').trim())
              .filter(Boolean)
              .map((line, i) => (
                <li key={i} className="flex gap-2.5 text-[1.02rem] leading-relaxed text-ink">
                  <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                  <span>{line}</span>
                </li>
              ))}
          </ul>
          <p className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold text-muted">{t.sources}:</span>
            {meta.sources.map((s) => (
              <a
                key={s.url}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-8 items-center rounded-full border border-tint bg-soft px-3 font-semibold text-brand hover:bg-tint"
              >
                {s.name} ↗
              </a>
            ))}
          </p>
          <CardReviewForm key={current} cardId={current} t={t} startNote={startNote} skipHref={skipTo ? `${base}?card=${skipTo}` : null} />
        </Card>
      ) : (
        <Card className="flex flex-col items-center gap-2 p-8 text-center">
          <span aria-hidden="true" className="text-4xl">
            🎉
          </span>
          <p className="text-lg font-semibold text-ink">{t.allDone}</p>
        </Card>
      )}

      <details className="rounded-2xl border border-line bg-surface">
        <summary className="flex min-h-12 cursor-pointer items-center px-5 text-sm font-semibold text-ink">{t.allCards}</summary>
        <ul className="flex flex-wrap gap-2 border-t border-line p-4">
          {order.map((id) => (
            <li key={id}>
              <Link
                href={`${base}?card=${id}`}
                aria-current={id === current ? 'page' : undefined}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${pill[states[id]]} ${
                  id === current ? 'ring-2 ring-brand' : ''
                }`}
              >
                <span aria-hidden="true">{mark[states[id]]}</span>
                {CATALOG.find((c) => c.id === id)!.title[lang]}
                {checkedByAnyone[id] ? <span aria-hidden="true">🩺</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </details>

      <Link href="/doctor" className="self-center text-sm font-semibold text-brand hover:underline">
        ← {t.back}
      </Link>
    </div>
  )
}
