import Link from 'next/link'
import { AskMedicine, AuthenticityCheck, DoseButtons, MedicineActions, MedicineForm } from './MedicineClient'
import { Icon } from '@/components/ui/Icon'
import { IconTile } from '@/components/ui/IconTile'
import { Notice } from '@/components/ui/Notice'
import { adherence, dayBefore, nextDose, safetyFindings, scheduleForDay, supplyEstimate, type DoseLog, type Medicine } from '@/lib/medicine/logic'
import { findingText } from '@/lib/medicine/text'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { Lang } from '@/lib/i18n/lang'
import type { IconName } from '@/lib/ui/icons'


function Section({ id, title, intro, icon, children }: { id: string; title: string; intro?: string; icon: IconName; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="glass flex scroll-mt-24 flex-col gap-4 rounded-2xl p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <IconTile name={icon} />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={`${id}-title`} className="text-xl font-bold">
            {title}
          </h2>
          {intro ? <p className="text-sm text-body">{intro}</p> : null}
        </div>
      </div>
      {children}
    </section>
  )
}

const askAbout = (m: Medicine, t: Dictionary['medicine']) =>
  `/patient?q=${encodeURIComponent(t.askQuestions.what.replaceAll('{m}', [m.name, m.strength].filter(Boolean).join(' ')))}`

/** The whole Medicine page from plain data, so a preview page can show it with made-up medicines. */
export function MedicineView({
  t,
  lang,
  medicines,
  logs,
  allergies,
  today,
  nowHm,
}: {
  t: Dictionary['medicine']
  lang: Lang
  medicines: Medicine[]
  logs: DoseLog[]
  allergies: string | null
  today: string
  nowHm: string
}) {
  const num = (n: number) => n.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')
  const current = medicines.filter((m) => m.stoppedOn === null || m.stoppedOn > today)
  const stopped = medicines.filter((m) => !current.includes(m))
  const schedule = scheduleForDay(medicines, logs, today)
  const week = adherence(logs.filter((l) => l.day >= dayBefore(today, 6)))
  const findings = safetyFindings(medicines, allergies, today)
  const supplies = new Map(current.map((m) => [m.id, supplyEstimate(m, logs)]))
  const lowCount = [...supplies.values()].filter((s) => s?.low).length
  const recordedToday = schedule.filter((r) => r.status !== null).length
  const next = nextDose(schedule, nowHm)

  const tiles: [string, string, IconName, boolean][] = [
    [t.dash.current, num(current.length), 'pill', false],
    [t.dash.today, schedule.length ? `${num(recordedToday)} / ${num(schedule.length)}` : t.dash.none, 'calendar', false],
    [t.dash.week, week.percent === null ? t.dash.none : `${num(week.percent)}%`, 'activity', false],
    [t.dash.alerts, num(findings.length), 'alert', findings.length > 0],
    [t.dash.low, num(lowCount), 'bell', lowCount > 0],
  ]

  const togetherHref =
    current.length > 1
      ? `/patient?q=${encodeURIComponent(t.togetherQ.replace('{list}', current.map((m) => [m.name, m.strength].filter(Boolean).join(' ')).join(', ')))}`
      : null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <p className="max-w-3xl text-body">{t.intro}</p>
      </div>
      <Notice>{t.aiNote}</Notice>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([label, value, icon, warn]) => (
          <li key={label} className="glass flex flex-col gap-2 rounded-2xl p-4">
            <Icon name={icon} className={`h-5 w-5 ${warn ? 'text-danger' : 'text-brand'}`} />
            <span className={`font-display text-2xl font-bold ${warn ? 'text-danger' : 'text-ink'}`}>{value}</span>
            <span className="text-xs text-body">{label}</span>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-1 rounded-2xl border border-brand/30 bg-tint/60 p-4">
        <span className="flex items-center gap-2 text-sm font-bold tracking-wide text-brand uppercase">
          <Icon name="bell" className="h-4 w-4" />
          {t.next.title}
        </span>
        <span className="text-lg font-semibold text-ink">
          {next
            ? `${next.name}${next.strength ? ` ${next.strength}` : ''} · ${t.next.at} ${next.slot}`
            : schedule.length
              ? t.next.allDone
              : t.next.noDoses}
        </span>
        <span className="text-xs text-body">{t.next.reminder}</span>
      </div>

      <Section id="today" title={t.todayTitle} intro={t.todayIntro} icon="calendar">
        {schedule.length ? (
          <ol className="flex flex-col gap-3">
            {schedule.map((r) => (
              <li key={`${r.medicineId}-${r.slot}`} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="rounded-xl bg-soft px-3 py-1.5 font-display text-lg font-bold text-brand">{r.slot}</span>
                  <div className="flex min-w-0 flex-col">
                    <span className="font-semibold text-ink">
                      {r.name} {r.strength ? <span className="font-normal text-body">{r.strength}</span> : null}
                    </span>
                    {r.instructions ? <span className="text-sm text-body">{r.instructions}</span> : null}
                    <span className="text-xs text-muted">{r.status ? t.statusHint[r.status] : t.notRecorded}</span>
                  </div>
                </div>
                <DoseButtons t={t} medicineId={r.medicineId} day={today} slot={r.slot} status={r.status} label={`${r.name} ${r.slot}`} />
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-body">{t.next.noDoses}</p>
        )}
      </Section>

      <Section id="list" title={t.listTitle} intro={t.listIntro} icon="pill">
        {current.length ? (
          <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {current.map((m) => {
              const s = supplies.get(m.id)
              return (
                <li key={m.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-lg font-bold text-ink">
                      {m.name} {m.strength ? <span className="font-normal text-body">{m.strength}</span> : null}
                    </span>
                    {m.ingredient ? <span className="text-sm text-body">{m.ingredient}</span> : null}
                  </div>
                  {m.instructions ? (
                    <div className="rounded-xl bg-soft px-3 py-2">
                      <span className="block text-xs font-semibold text-muted">{t.asWritten}</span>
                      <span className="text-sm text-ink">{m.instructions}</span>
                    </div>
                  ) : null}
                  <dl className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="inline text-muted">{t.fields.times}: </dt>
                      <dd className="inline font-semibold text-ink">{m.times.length ? m.times.join(', ') : t.noTimes}</dd>
                    </div>
                    <div>
                      <dt className="inline text-muted">{t.since}: </dt>
                      <dd className="inline text-ink">{m.startedOn}</dd>
                    </div>
                    {m.prescribedBy ? (
                      <div className="sm:col-span-2">
                        <dt className="inline text-muted">{t.by}: </dt>
                        <dd className="inline text-ink">{m.prescribedBy}</dd>
                      </div>
                    ) : null}
                    {s ? (
                      <div className="sm:col-span-2">
                        <dd className={s.low ? 'font-semibold text-danger' : 'text-ink'}>
                          {t.supply.replace('{n}', num(s.remaining))}
                          {s.daysLeft !== null ? ` · ${t.days.replace('{d}', num(s.daysLeft))}` : ''} ({t.estimate})
                        </dd>
                        {s.low ? <dd className="text-xs text-danger">{t.lowSupply}</dd> : null}
                      </div>
                    ) : null}
                  </dl>
                  <MedicineActions t={t} medicine={m} askHref={askAbout(m, t)} />
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-sm text-body">{t.empty}</p>
        )}
        <details className="rounded-2xl border border-dashed border-brand/50 bg-surface p-4" open={medicines.length === 0}>
          <summary className="cursor-pointer text-base font-semibold text-brand">+ {t.add}</summary>
          <div className="mt-4">
            <MedicineForm t={t} />
          </div>
        </details>
      </Section>

      <Section id="safety" title={t.safetyTitle} intro={t.safetyIntro} icon="shield">
        {findings.length ? (
          <ul className="flex flex-col gap-2">
            {findings.map((f) => (
              <li key={`${f.kind}-${'ingredient' in f ? f.ingredient : f.allergy}`} className="flex gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-4">
                <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-semibold text-ink">{findingText(f, t)}</span>
                  <span className="text-sm text-body">{t.safetyAction}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 text-sm font-semibold text-ok">
            <Icon name="shield" className="h-5 w-5" />
            {t.safetyNone}
          </p>
        )}
        <p className="text-sm text-body">{t.safetyLimits}</p>
        {!allergies ? (
          <p className="text-sm text-body">
            {t.noAllergies}{' '}
            <Link href="/patient/intelligence" className="font-semibold text-brand underline">
              {t.profileLink}
            </Link>
          </p>
        ) : null}
        {togetherHref ? (
          <Link href={togetherHref} className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-brand bg-surface px-4 text-sm font-semibold text-brand hover:bg-soft">
            <Icon name="chat" className="h-4 w-4" />
            {t.askTogether}
          </Link>
        ) : null}
      </Section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Section id="ask" title={t.askTitle} intro={t.askIntro} icon="chat">
          <AskMedicine t={t} />
        </Section>
        <Section id="report" title={t.reportTitle} intro={t.reportIntro} icon="activity">
          <Link
            href="/patient/medicine/report"
            className="inline-flex min-h-12 items-center gap-2 self-start rounded-full bg-brand px-6 font-semibold text-on-brand hover:bg-aqua"
          >
            <Icon name="book" className="h-5 w-5" />
            {t.reportOpen}
          </Link>
        </Section>
      </div>

      <Section id="genuine" title={t.authTitle} intro={t.authIntro} icon="search">
        <AuthenticityCheck t={t} today={today} />
      </Section>

      <Section id="history" title={t.historyTitle} intro={t.historyIntro} icon="book">
        {stopped.length ? (
          <ul className="flex flex-col gap-3">
            {stopped.map((m) => (
              <li key={m.id} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
                <span className="font-semibold text-ink">
                  {m.name} {m.strength ? <span className="font-normal text-body">{m.strength}</span> : null}
                </span>
                <span className="text-sm text-body">
                  {t.since}: {m.startedOn} · {t.stoppedOn}: {m.stoppedOn}
                </span>
                {m.instructions ? <span className="text-sm text-body">{m.instructions}</span> : null}
                <MedicineActions t={t} medicine={m} askHref={askAbout(m, t)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-body">{t.historyEmpty}</p>
        )}
      </Section>

      <Section id="later" title={t.laterTitle} intro={t.laterIntro} icon="map">
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {t.laterItems.map((item) => (
            <li key={item} className="flex items-center gap-2 rounded-xl border border-line bg-ground px-3 py-2.5 text-sm text-body">
              <Icon name="sparkles" className="h-4 w-4 shrink-0 text-muted" />
              {item}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}
