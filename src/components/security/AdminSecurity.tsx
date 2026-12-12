'use client'

import { useState } from 'react'
import { fieldClass, primarySmall, secondarySmall } from '@/components/pharmacy/handlers'
import { decideReportAction, setSwitchAction } from '@/lib/security/actions'
import type { RecordReport, ServiceSwitch } from '@/lib/security/logic'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { Lang } from '@/lib/i18n/lang'

type T = Dictionary['security']

const when = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }).format(new Date(iso))

/** The owner's off switches for outside services. */
export function ServiceSwitches({ t, lang, initial }: { t: T; lang: Lang; initial: ServiceSwitch[] }) {
  const w = t.switches
  const [list, setList] = useState(initial)
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const [failed, setFailed] = useState(false)
  const change = async (service: string, suspended: boolean) => {
    if (suspended && !window.confirm(w.confirm)) return
    setFailed(false)
    const next = await setSwitchAction(service, suspended, reasons[service] ?? '').catch(() => null)
    if (next) setList(next)
    else setFailed(true)
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">{w.intro}</p>
      <ul className="flex flex-col gap-2">
        {list.map((s) => (
          <li key={s.service} className={`flex flex-col gap-2 rounded-2xl border p-4 ${s.suspended ? 'border-danger/40 bg-danger/5' : 'border-line bg-surface'}`}>
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-ink">{w.services[s.service] ?? s.service}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${s.suspended ? 'bg-danger/15 text-danger' : 'bg-ok/15 text-ink'}`}>
                {s.suspended ? w.off : w.on}
              </span>
            </span>
            {s.reason ? <span className="text-sm text-body">{s.reason}</span> : null}
            {s.changedAt ? <span className="text-xs text-muted">{w.changed.replace('{when}', when(s.changedAt, lang))}</span> : null}
            <div className="flex flex-wrap items-end gap-2">
              {!s.suspended ? (
                <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs font-semibold">
                  {w.reason}
                  <input
                    className={fieldClass}
                    maxLength={300}
                    value={reasons[s.service] ?? ''}
                    onChange={(e) => setReasons({ ...reasons, [s.service]: e.target.value })}
                  />
                </label>
              ) : null}
              <button type="button" className={s.suspended ? primarySmall : secondarySmall} onClick={() => void change(s.service, !s.suspended)}>
                {s.suspended ? w.resume : w.suspend}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {failed ? (
        <p role="alert" className="text-sm text-danger">
          {w.failed}
        </p>
      ) : null}
    </div>
  )
}

/** The owner reviews patients' mistake reports. */
export function ReportDecisions({ t, lang, initial }: { t: T; lang: Lang; initial: RecordReport[] }) {
  const w = t.reports
  const [list, setList] = useState(initial)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [failed, setFailed] = useState(false)
  const decide = async (id: string, status: 'fixed' | 'not_changed') => {
    setFailed(false)
    const next = await decideReportAction(id, status, notes[id] ?? '').catch(() => null)
    if (next) setList(next)
    else setFailed(true)
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">{w.intro}</p>
      {list.length === 0 ? <p className="text-sm text-body">{w.none}</p> : null}
      <ul className="flex flex-col gap-2">
        {list.map((x) => (
          <li key={x.id} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 text-sm">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <b className="text-ink">
                {t.report.abouts[x.about]} · {x.patientName ?? '—'} {x.bilunaId ? <span className="font-mono text-xs text-muted">{x.bilunaId}</span> : null}
              </b>
              <span className="text-xs font-bold">{t.report.status[x.status]}</span>
            </span>
            <span className="whitespace-pre-wrap text-body">{x.details}</span>
            <span className="text-xs text-muted">{when(x.createdAt, lang)}</span>
            {x.status === 'open' ? (
              <div className="flex flex-col gap-2">
                <label className="flex flex-col gap-1 text-xs font-semibold">
                  {w.note}
                  <input className={fieldClass} maxLength={500} value={notes[x.id] ?? ''} onChange={(e) => setNotes({ ...notes, [x.id]: e.target.value })} />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={primarySmall} onClick={() => void decide(x.id, 'fixed')}>
                    {w.fixed}
                  </button>
                  <button type="button" className={secondarySmall} onClick={() => void decide(x.id, 'not_changed')}>
                    {w.kept}
                  </button>
                </div>
              </div>
            ) : x.ownerNote ? (
              <span className="text-ink">
                <b>{t.report.ownerNote}:</b> {x.ownerNote}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {failed ? (
        <p role="alert" className="text-sm text-danger">
          {w.failed}
        </p>
      ) : null}
    </div>
  )
}
