"use client";

import { useState } from "react";
import { CheckedBadge } from "@/components/consult/SummaryPanel";
import type { DoctorCard } from "@/lib/consult/doctors";
import { filterBySpecialty, specialtiesIn } from "@/lib/consult/doctors";
import type { NavigatorDict } from "@/lib/i18n/navigator-dict";
import type { Lang } from "@/lib/i18n/lang";
import {
  addDays,
  checkRequest,
  DAY_PARTS,
  dhakaToday,
  MODES,
  type Appointment,
  type RequestError,
  type RequestInput,
} from "@/lib/navigator/logic";

export type DoctorHandlers = {
  request: (
    input: RequestInput,
  ) => Promise<
    { ok: true; list: Appointment[] } | { ok: false; error: RequestError }
  >;
  save: (doctorId: string) => Promise<string | null>;
};

const input =
  "min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted";

/** BiLuna doctors the owner checked, by name only. Facts can be compared side by side; nothing is scored or ranked. */
export function Doctors({
  t,
  lang,
  doctors,
  specialtyNames,
  savedRefs,
  handlers,
  onRequested,
  onSaved,
}: {
  t: NavigatorDict;
  lang: Lang;
  doctors: DoctorCard[];
  specialtyNames: Record<string, string>;
  savedRefs: ReadonlySet<string>;
  handlers: DoctorHandlers;
  onRequested: (list: Appointment[]) => void;
  onSaved: (doctorId: string, savedId: string) => void;
}) {
  const d = t.doctors;
  const [specialty, setSpecialty] = useState("all");
  const [compare, setCompare] = useState<string[]>([]);
  const [compareFull, setCompareFull] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [savedNow, setSavedNow] = useState<Set<string>>(new Set());

  if (!doctors.length)
    return (
      <p className="rounded-2xl border border-line bg-surface p-5 text-body">
        {d.none}
      </p>
    );

  const list = filterBySpecialty(doctors, specialty);
  const present = specialtiesIn(doctors);
  const nameOf = (s: string | null) => (s ? (specialtyNames[s] ?? s) : "—");
  const langs = (l: ("en" | "bn")[]) => l.map((x) => d.langNames[x]).join(", ");
  const compared = doctors.filter((x) => compare.includes(x.id));

  function toggleCompare(id: string) {
    setCompareFull(false);
    setCompare((c) => {
      if (c.includes(id)) return c.filter((x) => x !== id);
      if (c.length >= 3) {
        setCompareFull(true);
        return c;
      }
      return [...c, id];
    });
  }

  async function save(id: string) {
    const savedId = await handlers.save(id).catch(() => null);
    if (savedId) {
      setSavedNow((s) => new Set(s).add(id));
      onSaved(id, savedId);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-body">{d.intro}</p>
      {present.length > 1 ? (
        <label className="flex max-w-xs flex-col gap-1 text-sm font-semibold text-ink">
          {d.specialty}
          <select
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            className={input}
          >
            <option value="all">{d.all}</option>
            {present.map((s) => (
              <option key={s} value={s}>
                {nameOf(s)}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {compared.length >= 2 ? (
        <section
          aria-labelledby="compare-title"
          className="flex flex-col gap-2 rounded-2xl border border-brand/40 bg-tint/40 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="compare-title" className="font-semibold text-ink">
              {d.compareTitle}
            </h3>
            <button
              type="button"
              onClick={() => setCompare([])}
              className="min-h-11 rounded-full px-3 text-sm font-semibold text-brand hover:bg-soft"
            >
              {d.clearCompare}
            </button>
          </div>
          <p className="text-xs text-muted">{d.compareNote}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-sm">
              <thead>
                <tr>
                  <th className="p-2" />
                  {compared.map((x) => (
                    <th
                      key={x.id}
                      scope="col"
                      className="p-2 font-semibold text-ink"
                    >
                      {x.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["specialty", (x: DoctorCard) => nameOf(x.specialty)],
                    ["workplace", (x: DoctorCard) => x.workplace ?? "—"],
                    ["languages", (x: DoctorCard) => langs(x.languages) || "—"],
                    ["about", (x: DoctorCard) => x.bio ?? "—"],
                    ["checked", () => d.yes],
                  ] as const
                ).map(([row, value]) => (
                  <tr key={row} className="border-t border-line align-top">
                    <th scope="row" className="p-2 font-semibold text-body">
                      {d.rows[row]}
                    </th>
                    {compared.map((x) => (
                      <td key={x.id} className="p-2 text-ink">
                        {value(x)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      {compareFull ? (
        <p role="alert" className="text-sm font-semibold text-warn">
          {d.compareMax}
        </p>
      ) : null}

      <ul className="flex flex-col gap-3">
        {list.map((x) => {
          const isSaved = savedRefs.has(x.id) || savedNow.has(x.id);
          const inCompare = compare.includes(x.id);
          return (
            <li
              key={x.id}
              className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
            >
              <div className="flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-lg font-semibold text-ink">
                    {x.name}
                  </span>
                  <CheckedBadge label={d.checked} note={d.checkedNote} />
                </span>
                <span className="text-sm text-body">
                  {[nameOf(x.specialty), x.workplace]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {x.languages.length ? (
                  <span className="text-xs text-muted">
                    {d.speaks}: {langs(x.languages)}
                  </span>
                ) : null}
                {x.bio ? (
                  <p className="text-sm leading-relaxed text-body">{x.bio}</p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAsking(asking === x.id ? null : x.id);
                    setSentTo(null);
                  }}
                  aria-expanded={asking === x.id}
                  className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-aqua"
                >
                  {d.request}
                </button>
                <button
                  type="button"
                  onClick={() => toggleCompare(x.id)}
                  aria-pressed={inCompare}
                  className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${
                    inCompare
                      ? "border-brand bg-soft text-brand"
                      : "border-line bg-surface text-body hover:border-brand"
                  }`}
                >
                  {inCompare ? `✓ ${d.comparing}` : d.compare}
                </button>
                <button
                  type="button"
                  onClick={() => save(x.id)}
                  disabled={isSaved}
                  aria-pressed={isSaved}
                  className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-body hover:border-brand disabled:opacity-70"
                >
                  {isSaved ? `★ ${d.saved}` : `☆ ${d.save}`}
                </button>
              </div>
              {sentTo === x.id ? (
                <p
                  role="status"
                  className="rounded-xl border border-ok/40 bg-ok/10 px-3 py-2 text-sm font-semibold text-ink"
                >
                  {t.form.sent}
                </p>
              ) : null}
              {asking === x.id ? (
                <RequestForm
                  t={t}
                  lang={lang}
                  doctor={x}
                  onClose={() => setAsking(null)}
                  send={handlers.request}
                  onSent={(next) => {
                    setAsking(null);
                    setSentTo(x.id);
                    onRequested(next);
                  }}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function RequestForm({
  t,
  doctor,
  send,
  onSent,
  onClose,
}: {
  t: NavigatorDict;
  lang: Lang;
  doctor: DoctorCard;
  send: DoctorHandlers["request"];
  onSent: (list: Appointment[]) => void;
  onClose: () => void;
}) {
  const f = t.form;
  const today = dhakaToday();
  const [reason, setReason] = useState("");
  const [day, setDay] = useState(addDays(today, 1));
  const [part, setPart] = useState<string>("any");
  const [mode, setMode] = useState<string>("in_person");
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = { doctorId: doctor.id, reason, day, part, mode };
    const checked = checkRequest(value, today);
    if (!checked.ok) return setError(checked.error);
    setBusy(true);
    setError(null);
    try {
      const res = await send(checked.value);
      if (res.ok) onSent(res.list);
      else setError(res.error);
    } catch {
      setError("failed");
    }
    setBusy(false);
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-2xl border border-brand/30 bg-tint/30 p-4"
      aria-label={f.title.replace("{d}", doctor.name)}
    >
      <h3 className="font-semibold text-ink">
        {f.title.replace("{d}", doctor.name)}
      </h3>
      <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
        {f.reason}
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          maxLength={500}
          required
          minLength={5}
          className={`${input} min-h-24 py-2.5 font-normal`}
        />
        <span className="text-xs font-normal text-muted">{f.reasonHint}</span>
      </label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
          {f.day}
          <input
            type="date"
            value={day}
            min={today}
            max={addDays(today, 60)}
            onChange={(e) => setDay(e.target.value)}
            className={`${input} font-normal`}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
          {f.part}
          <select
            value={part}
            onChange={(e) => setPart(e.target.value)}
            className={`${input} font-normal`}
          >
            {DAY_PARTS.map((p) => (
              <option key={p} value={p}>
                {f.parts[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
          {f.mode}
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className={`${input} font-normal`}
          >
            {MODES.map((m) => (
              <option key={m} value={m}>
                {f.modes[m]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-xs text-body">🔒 {f.privacy}</p>
      <p className="text-xs font-semibold text-ink">{f.pending}</p>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-warn">
          {f.errors[error]}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-on-brand hover:bg-aqua disabled:opacity-60"
        >
          {busy ? f.sending : f.send}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-body"
        >
          {f.cancel}
        </button>
      </div>
    </form>
  );
}
