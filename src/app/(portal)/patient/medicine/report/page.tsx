import type { Metadata } from 'next'
import Link from 'next/link'
import { PrintButton } from '@/components/medicine/MedicineClient'
import { requirePortal } from '@/lib/auth/require-portal'
import { getDict } from '@/lib/i18n/server'
import { getProfile } from '@/lib/intelligence/store'
import { adherence, dayBefore, dhakaDay, safetyFindings } from '@/lib/medicine/logic'
import { listMedicines, recentDoseLogs } from '@/lib/medicine/store'
import { findingText } from '@/lib/medicine/text'

export const metadata: Metadata = { title: 'Medication report · BiLuna' }

/** One page with the medicine list, 7 days of recorded doses and the safety notes, made to print or save as PDF. */
export default async function MedicineReportPage() {
  const session = await requirePortal('patient')
  const { dict, lang } = await getDict()
  const t = dict.medicine
  const r = t.report

  const [medicines, logs, profile] = await Promise.all([listMedicines(), recentDoseLogs(7), getProfile()])
  const today = dhakaDay()
  const days = Array.from({ length: 7 }, (_, i) => dayBefore(today, i))
  const current = medicines.filter((m) => m.stoppedOn === null || m.stoppedOn > today)
  const stopped = medicines.filter((m) => !current.includes(m))
  const findings = safetyFindings(medicines, profile?.allergies ?? null, today)
  const a = adherence(logs)
  const byDay = (day: string) =>
    logs
      .filter((l) => l.day === day)
      .map((l) => ({ ...l, name: medicines.find((m) => m.id === l.medicineId)?.name ?? '' }))
      .sort((x, y) => x.slot.localeCompare(y.slot))

  const cell = 'border border-line px-2.5 py-2 text-left align-top'

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-5 rounded-2xl bg-surface p-5 text-ink sm:p-8 print:max-w-none print:p-0" lang={lang}>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/patient/medicine" className="text-sm font-semibold text-brand hover:text-aqua">
          ← {r.back}
        </Link>
        <PrintButton label={r.print} />
      </div>

      <div className="flex flex-col gap-1 border-b border-line pb-4">
        <span className="text-sm font-bold text-brand">BiLuna</span>
        <h1 className="text-2xl font-bold">{r.heading}</h1>
        <p className="text-sm text-body">
          {r.for}: {session.displayName} · {r.made}: {today}
        </p>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{r.current}</h2>
        {current.length ? (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-soft">
                <th className={cell}>{t.fields.name}</th>
                <th className={cell}>{t.asWritten}</th>
                <th className={cell}>{t.fields.times}</th>
                <th className={cell}>{t.since}</th>
              </tr>
            </thead>
            <tbody>
              {current.map((m) => (
                <tr key={m.id}>
                  <td className={cell}>
                    <strong>{m.name}</strong> {m.strength}
                    {m.ingredient ? <div className="text-body">{m.ingredient}</div> : null}
                    {m.prescribedBy ? <div className="text-muted">{t.by}: {m.prescribedBy}</div> : null}
                  </td>
                  <td className={cell}>{m.instructions || '—'}</td>
                  <td className={cell}>{m.times.join(', ') || '—'}</td>
                  <td className={cell}>{m.startedOn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-body">{t.empty}</p>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{r.doses}</h2>
        <p className="text-sm text-body">{a.percent === null ? r.noRecords : r.adherence.replace('{p}', String(a.percent))}</p>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-soft">
              <th className={cell}>{r.day}</th>
              <th className={cell}>{t.todayTitle}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => {
              const rows = byDay(day)
              return (
                <tr key={day}>
                  <td className={`${cell} whitespace-nowrap`}>{day}</td>
                  <td className={cell}>
                    {rows.length ? rows.map((l) => `${l.slot} ${l.name}: ${t.status[l.status]}`).join(' · ') : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{r.safety}</h2>
        {findings.length ? (
          <ul className="list-disc pl-5 text-sm">
            {findings.map((f) => (
              <li key={`${f.kind}-${'ingredient' in f ? f.ingredient : f.allergy}`}>{findingText(f, t)}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-body">{t.safetyNone}</p>
        )}
      </section>

      {stopped.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">{r.history}</h2>
          <ul className="list-disc pl-5 text-sm">
            {stopped.map((m) => (
              <li key={m.id}>
                {m.name} {m.strength} · {m.startedOn} → {m.stoppedOn}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="border-t border-line pt-4 text-xs text-body">{r.footer}</p>
    </article>
  )
}
