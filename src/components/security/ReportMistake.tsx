'use client'

import { useState } from 'react'
import { fieldClass, primarySmall } from '@/components/pharmacy/handlers'
import { reportMistakeAction } from '@/lib/security/actions'
import { REPORT_ABOUT, type RecordReport, type ReportAbout } from '@/lib/security/logic'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { Lang } from '@/lib/i18n/lang'

type T = Dictionary['security']

const day = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' }).format(new Date(iso))

/** "Report a mistake in my record" and the person's own reports with the owner's decisions. */
export function ReportMistake({ t, lang, initial, demo }: { t: T; lang: Lang; initial: RecordReport[]; demo: boolean }) {
  const r = t.report
  const [list, setList] = useState(initial)
  const [about, setAbout] = useState<ReportAbout>('doctor_note')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">{r.intro}</p>
      {demo ? (
        <p className="text-sm text-body">{r.errors.demo}</p>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setNote(null)
            const res = await reportMistakeAction(about, details).catch(() => ({ ok: false as const, error: 'failed' as const }))
            setBusy(false)
            if (res.ok) {
              setList(res.reports)
              setDetails('')
              setNote({ ok: true, text: r.sent })
            } else setNote({ ok: false, text: r.errors[res.error] })
          }}
        >
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {r.about}
            <select className={fieldClass} value={about} onChange={(e) => setAbout(e.target.value as ReportAbout)}>
              {REPORT_ABOUT.map((a) => (
                <option key={a} value={a}>
                  {r.abouts[a]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {r.details}
            <textarea className={`${fieldClass} min-h-24 py-2.5`} value={details} maxLength={1000} required minLength={10} onChange={(e) => setDetails(e.target.value)} />
          </label>
          {note ? (
            <p role={note.ok ? 'status' : 'alert'} className={`text-sm font-semibold ${note.ok ? 'text-ok' : 'text-danger'}`}>
              {note.text}
            </p>
          ) : null}
          <button type="submit" className={`${primarySmall} self-start`} disabled={busy}>
            {r.send}
          </button>
        </form>
      )}
      <h3 className="mt-2 font-bold text-ink">{r.mine}</h3>
      {list.length === 0 ? (
        <p className="text-sm text-body">{r.none}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((x) => (
            <li key={x.id} className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-3 text-sm">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <b className="text-ink">{r.abouts[x.about]}</b>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${x.status === 'open' ? 'bg-warn/15 text-ink' : 'bg-ok/15 text-ink'}`}>{r.status[x.status]}</span>
              </span>
              <span className="whitespace-pre-wrap text-body">{x.details}</span>
              {x.ownerNote ? (
                <span className="text-ink">
                  <b>{r.ownerNote}:</b> {x.ownerNote}
                </span>
              ) : null}
              <span className="text-xs text-muted">{day(x.createdAt, lang)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
