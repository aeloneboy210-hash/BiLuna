import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DecisionForm } from '@/components/doctor/DoctorForms'
import { Card } from '@/components/ui/Card'
import { Notice } from '@/components/ui/Notice'
import { requireSignedIn } from '@/lib/auth/require-portal'
import type { Specialty } from '@/lib/doctor/apply'
import { BMDC_SEARCH_URL } from '@/lib/doctor/review'
import { doctorApplications, type DoctorApplication } from '@/lib/doctor/store'
import { getDict } from '@/lib/i18n/server'
import { localDigits } from '@/lib/i18n/lang'
import { CATALOG, cardMeta } from '@/lib/knowledge/catalog'
import { adminCardReviews, cardChecks } from '@/lib/knowledge/reviews'
import { formatDhaka } from '@/lib/ui/dhaka-time'

export const metadata: Metadata = { title: 'Doctor checks', robots: { index: false } }
export const dynamic = 'force-dynamic'

/** The owner's check of healthcare professionals. Anyone else gets "not found": the database refuses them the list. */
export default async function AdminPage() {
  await requireSignedIn()
  const list = await doctorApplications()
  if (!list) notFound()
  const { dict, lang } = await getDict()
  const t = dict.admin
  const groups: { key: 'pending' | 'approved' | 'rejected'; title: string }[] = [
    { key: 'pending', title: t.waiting },
    { key: 'approved', title: t.approved },
    { key: 'rejected', title: t.rejected },
  ]
  const when = (iso: string) => formatDhaka(iso, lang)
  const [checks, reviews] = await Promise.all([cardChecks(), adminCardReviews()])
  const changes = reviews.filter((r) => r.verdict === 'change')
  const c = t.cards

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">🛡️ {t.title}</h1>
        <Notice>{t.intro}</Notice>
      </div>
      {groups.map(({ key, title }) => {
        const items = list.filter((d) => d.status === key)
        return (
          <section key={key} aria-labelledby={`g-${key}`} className="flex flex-col gap-3">
            <h2 id={`g-${key}`} className="text-xl font-semibold">
              {title} <span className="text-muted">({items.length})</span>
            </h2>
            {items.length === 0 ? (
              <Card className="p-5 text-body">{t.none}</Card>
            ) : (
              <ul className="flex flex-col gap-3">
                {items.map((d) => (
                  <li key={d.id}>
                    <Applicant d={d} t={t} specialties={dict.joinDoctor.specialties} when={when} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
      <section aria-labelledby="g-cards" className="flex flex-col gap-3">
        <h2 id="g-cards" className="text-xl font-semibold">
          📚 {c.title}
        </h2>
        <p className="text-sm text-body">{c.intro}</p>
        <p className="text-sm font-semibold text-ink">
          {localDigits(c.checked.replace('{n}', String(Object.keys(checks).length)).replace('{m}', String(CATALOG.length)), lang)}
        </p>
        <h3 className="text-base font-semibold">
          {c.changes} <span className="text-muted">({changes.length})</span>
        </h3>
        {changes.length === 0 ? (
          <Card className="p-5 text-body">{c.none}</Card>
        ) : (
          <ul className="flex flex-col gap-3">
            {changes.map((r, i) => (
              <li key={`${r.cardId}-${i}`}>
                <Card className="flex flex-col gap-1.5 p-4">
                  <p className="font-semibold text-ink">
                    {cardMeta(r.cardId)?.title[lang]}{' '}
                    <span className="text-sm font-normal text-muted">
                      · {c.from.replace('{name}', r.doctorName)} · {when(r.at)}
                    </span>
                  </p>
                  <p className="text-sm whitespace-pre-wrap text-body">{r.note}</p>
                  {r.current ? null : <p className="text-xs text-muted">{c.older}</p>}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function Applicant({
  d,
  t,
  specialties,
  when,
}: {
  d: DoctorApplication
  t: Awaited<ReturnType<typeof getDict>>['dict']['admin']
  specialties: Record<Specialty, string>
  when: (iso: string) => string
}) {
  return (
    <Card className={`flex flex-col gap-4 p-5 ${d.status === 'pending' ? 'border-brand/40' : ''}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg font-semibold">{d.name}</span>
        <span className="text-sm text-muted">{specialties[d.specialty as Specialty] ?? d.specialty}</span>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="font-semibold text-muted">BMDC</dt>
        <dd className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-base font-semibold text-ink">{d.bmdc}</span>
          <a
            href={BMDC_SEARCH_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand underline underline-offset-4"
          >
            {t.bmdcCheck} ↗
          </a>
        </dd>
        <dt className="font-semibold text-muted">{t.email}</dt>
        <dd className="break-all text-ink">{d.email}</dd>
        <dt className="font-semibold text-muted">{t.workplace}</dt>
        <dd className="text-ink">{d.workplace}</dd>
        <dt className="font-semibold text-muted">{t.languages}</dt>
        <dd className="text-ink">{d.languages.map((l) => (l === 'bn' ? 'বাংলা' : 'English')).join(', ')}</dd>
        <dt className="font-semibold text-muted">{t.sent}</dt>
        <dd className="text-ink">{when(d.submittedAt)}</dd>
        {d.reviewedAt ? (
          <>
            <dt className="font-semibold text-muted">{t.decided}</dt>
            <dd className="text-ink">
              {when(d.reviewedAt)}
              {d.reason ? ` · ${d.reason}` : ''}
            </dd>
          </>
        ) : null}
      </dl>
      <DecisionForm t={t} doctorId={d.id} current={d.status} />
    </Card>
  )
}
