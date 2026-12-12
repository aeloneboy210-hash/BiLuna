"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import type { NavigatorDict } from "@/lib/i18n/navigator-dict";
import type { Lang } from "@/lib/i18n/lang";
import { answerRequestAction } from "@/lib/navigator/doctor-actions";
import {
  addDays,
  dhakaToday,
  isPast,
  type AnswerError,
  type DoctorRequest,
} from "@/lib/navigator/logic";
import { formatDay, formatDhaka } from "@/lib/ui/dhaka-time";

const input =
  "min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted";
const statusClass: Record<DoctorRequest["status"], string> = {
  requested: "bg-warn/15 text-ink",
  confirmed: "bg-ok/15 text-ink",
  declined: "bg-danger/10 text-danger",
  cancelled: "bg-soft text-body",
};

/** Requests patients sent through Navigator. Only the doctor's confirmed time makes one confirmed. */
export function AppointmentRequests({
  t,
  lang,
  requests: first,
}: {
  t: NavigatorDict;
  lang: Lang;
  requests: DoctorRequest[];
}) {
  const d = t.doctorSide;
  const [list, setList] = useState(first);
  const waiting = list.filter((r) => r.status === "requested").length;

  return (
    <section aria-labelledby="appt-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2
          id="appt-title"
          className="flex flex-wrap items-center gap-2 text-xl font-semibold"
        >
          {d.title}
          {waiting ? (
            <span className="rounded-full bg-brand px-2.5 py-0.5 text-sm font-bold text-on-brand">
              {waiting} · {d.newCount}
            </span>
          ) : null}
        </h2>
        <p className="text-sm text-body">{d.intro}</p>
      </div>
      {list.length ? (
        <ul className="flex flex-col gap-3">
          {list.map((r) => (
            <li key={r.id}>
              <RequestCard t={t} lang={lang} r={r} onList={setList} />
            </li>
          ))}
        </ul>
      ) : (
        <Card className="p-5 text-body">{d.none}</Card>
      )}
    </section>
  );
}

function RequestCard({
  t,
  lang,
  r,
  onList,
}: {
  t: NavigatorDict;
  lang: Lang;
  r: DoctorRequest;
  onList: (l: DoctorRequest[]) => void;
}) {
  const d = t.doctorSide;
  const today = dhakaToday();
  const open =
    r.status === "requested" || (r.status === "confirmed" && !isPast(r));
  const [editing, setEditing] = useState(r.status === "requested");
  const [date, setDate] = useState(
    r.preferredDay >= today ? r.preferredDay : today,
  );
  const [time, setTime] = useState(
    r.preferredPart === "afternoon"
      ? "15:00"
      : r.preferredPart === "evening"
        ? "18:00"
        : "10:00",
  );
  const [note, setNote] = useState(r.doctorNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AnswerError | null>(null);

  async function answer(confirm: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await answerRequestAction(r.id, confirm, date, time, note);
      if (res.ok) onList(res.list);
      else setError(res.error);
    } catch {
      setError("failed");
    }
    setBusy(false);
  }

  const asked = d.asked
    .replace("{day}", formatDay(`${r.preferredDay}T12:00:00+06:00`, lang))
    .replace("{part}", t.form.parts[r.preferredPart]);

  return (
    <Card className="flex flex-col gap-2 p-5 text-sm">
      <span className="flex flex-wrap items-center justify-between gap-2">
        <b className="font-display text-lg text-ink">{r.patientName}</b>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusClass[r.status]}`}
        >
          {t.mine.status[r.status]}
        </span>
      </span>
      <span className="text-body">
        {asked} · {t.form.modes[r.mode]}
      </span>
      <p className="whitespace-pre-wrap text-ink">“{r.reason}”</p>
      {r.status === "confirmed" && r.confirmedFor ? (
        <span className="font-semibold text-ink">
          {d.confirmedFor.replace("{time}", formatDhaka(r.confirmedFor, lang))}
        </span>
      ) : null}
      {r.doctorNote && !editing ? (
        <span className="text-body">{r.doctorNote}</span>
      ) : null}
      {open && !editing ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="min-h-11 self-start rounded-full border border-line px-4 font-semibold text-body hover:border-brand"
        >
          {d.change}
        </button>
      ) : null}
      {open && editing ? (
        <div className="flex flex-col gap-3 rounded-xl bg-soft p-3">
          <span className="font-semibold text-ink">{d.confirmAt}</span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 font-semibold text-ink">
              {d.date}
              <input
                type="date"
                value={date}
                min={today}
                max={addDays(today, 90)}
                onChange={(e) => setDate(e.target.value)}
                className={`${input} font-normal`}
              />
            </label>
            <label className="flex flex-col gap-1 font-semibold text-ink">
              {d.time}
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={`${input} font-normal`}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 font-semibold text-ink">
            {d.note}
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={300}
              placeholder={d.notePlaceholder}
              className={`${input} min-h-20 py-2.5 font-normal`}
            />
          </label>
          {error ? (
            <p role="alert" className="font-semibold text-warn">
              {d.errors[error]}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => answer(true)}
              className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 font-semibold text-on-brand hover:bg-aqua disabled:opacity-60"
            >
              {busy ? d.saving : d.confirm}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => answer(false)}
              className="inline-flex min-h-11 items-center rounded-full border border-danger px-4 font-semibold text-danger hover:bg-danger/10 disabled:opacity-60"
            >
              {d.decline}
            </button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
