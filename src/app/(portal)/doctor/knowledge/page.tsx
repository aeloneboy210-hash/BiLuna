import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { PortalShell } from '@/components/PortalShell'
import { CardReviewForm } from '@/components/doctor/DoctorForms'
import { Card } from '@/components/ui/Card'
import { requirePortal } from '@/lib/auth/require-portal'
import { myDoctorDetails } from '@/lib/doctor/store'
import { localDigits } from '@/lib/i18n/lang'
import { getDict } from '@/lib/i18n/server'
import { CATALOG } from '@/lib/knowledge/catalog'
import { CONTENT } from '@/lib/knowledge/content'
import { myCardReviews } from '@/lib/knowledge/reviews'
import { cardVersions, reviewState, type ReviewState } from '@/lib/knowledge/version'
import { formatDhaka } from '@/lib/ui/dhaka-time'

export const metadata: Metadata = { title: 'Guideline cards · Healthcare Professional Portal' }

const pill: Record<ReviewState, string> = {
  todo: 'bg-soft text-brand',
  ok: 'bg-ok/15 text-ok',
  change: 'bg-warn/15 text-warn',
  updated: 'bg-warn/15 text-warn',
}

/** Continuous Knowledge Updates: a checked doctor reads each guideline card and says whether it is right. */
export default async function DoctorKnowledgePage() {
  await requirePortal('doctor')
  const { dict, lang } = await getDict()
  const t = dict.doctor.cards
  const details = await myDoctorDetails()
  if (details?.status !== 'approved') redirect('/doctor')
  const versions = cardVersions()
  const mine = await myCardReviews()
  const cards = CATALOG.map((c) => ({ ...c, state: reviewState(mine[c.id], versions[c.id]), mine: mine[c.id] }))
  const done = cards.filter((c) => c.state === 'ok' || c.state === 'change').length
  // Cards still waiting (or changed since) come first, so the next one to read is at the top.
  const order: Record<ReviewState, number> = { todo: 0, updated: 0, change: 1, ok: 2 }
  cards.sort((a, b) => order[a.state] - order[b.state])

  return (
    <PortalShell icon="stethoscope" portalName={dict.portals.doctor.name} title={t.title} subtitle={t.intro}>
      <p className="text-sm font-semibold text-ink">
        {localDigits(t.progress.replace('{n}', String(done)).replace('{m}', String(cards.length)), lang)}
      </p>
      <ul className="flex flex-col gap-3">
        {cards.map((c) => (
          <li key={c.id}>
            <Card className="p-0">
              <details open={c.state === 'todo' || c.state === 'updated'} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3">
                  <span className="text-base font-semibold text-ink">{c.title[lang]}</span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${pill[c.state]}`}>
                    {t[c.state]}
                    {c.mine && c.state !== 'updated' ? ` · ${formatDhaka(c.mine.at, lang)}` : ''}
                  </span>
                </summary>
                <div className="flex flex-col gap-3 border-t border-line px-5 py-4">
                  <ul lang="en" className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-body">
                    {CONTENT[c.id].facts
                      .split('\n')
                      .map((line) => line.replace(/^-\s*/, '').trim())
                      .filter(Boolean)
                      .map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                  </ul>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-semibold text-muted">{t.sources}:</span>
                    {c.sources.map((s) => (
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
                  <CardReviewForm cardId={c.id} t={t} startNote={c.state === 'change' ? (c.mine?.note ?? null) : null} />
                </div>
              </details>
            </Card>
          </li>
        ))}
      </ul>
      <Link href="/doctor" className="mx-auto text-sm font-semibold text-brand hover:underline">
        ← {t.back}
      </Link>
    </PortalShell>
  )
}
