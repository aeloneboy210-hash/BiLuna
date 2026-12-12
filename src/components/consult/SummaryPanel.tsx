"use client";

import { useEffect, useRef, useState } from "react";
import {
  prepareSummary,
  updateSummary,
} from "@/app/(portal)/patient/health/actions";
import { ConversationThread } from "@/components/consult/ConversationThread";
import { SummaryView } from "@/components/consult/SummaryView";
import { Icon } from "@/components/ui/Icon";
import {
  filterBySpecialty,
  specialtiesIn,
  type DoctorCard,
  type HistoryLine,
} from "@/lib/consult/doctors";
import type { PatientSummary } from "@/lib/consult/store";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import { formatDhaka } from "@/lib/ui/dhaka-time";

type T = Dictionary["summary"];
type ErrorKey = keyof T["errors"];

const dateFmt = (iso: string, lang: Lang) => formatDhaka(iso, lang);

/**
 * Consultation Prep: BiLuna turns the chat into a summary, the patient checks it, adds a note, picks one approved
 * doctor (listed by name, never ranked) and shares, or stops sharing. Nothing is shared without the patient's tap.
 * Below it, the access history the database keeps: shared, opened, note written, sharing stopped.
 */
export function SummaryPanel({
  conversationId,
  initial,
  doctors,
  lang,
  onClose,
  onChange,
  t,
  tThread,
  tDanger,
  tSpecialties,
  lab = false,
}: {
  conversationId: string;
  initial: PatientSummary | null;
  /** Approved doctors this person can share with, A to Z. Empty when there are none yet. */
  doctors: DoctorCard[];
  lang: Lang;
  onClose: () => void;
  onChange: (s: PatientSummary) => void;
  t: T;
  tThread: Dictionary["thread"];
  tDanger: Dictionary["health"]["danger"];
  tSpecialties: Dictionary["joinDoctor"]["specialties"];
  /** Preview test page only: the conversation stays on the page and nothing is sent. */
  lab?: boolean;
}) {
  const [specialty, setSpecialty] = useState("all");
  const [chosen, setChosen] = useState<string | null>(
    doctors.length === 1 ? doctors[0].id : null,
  );
  const [summary, setSummary] = useState<PatientSummary | null>(initial);
  const [note, setNote] = useState(initial?.content.note ?? "");
  const [making, setMaking] = useState(!initial);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const started = useRef(false);

  async function make() {
    setMaking(true);
    setError(null);
    // A dropped connection must not leave the panel spinning: it becomes the usual error message.
    const r = await prepareSummary({ conversationId, lang }).catch(
      () => ({ ok: false, error: "error" }) as const,
    );
    setMaking(false);
    if (!r.ok) return setError(r.error);
    setSummary(r.summary);
    onChange(r.summary);
    setNote(r.summary.content.note);
    setSaved(false);
  }

  // A chat with no summary yet gets one as soon as the panel opens.
  useEffect(() => {
    if (initial || started.current) return;
    started.current = true;
    void make();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function act(
    action: "note" | "share" | "stop" | "medicines" | "noMedicines",
  ) {
    if (!summary) return;
    if (action === "share" && !chosen) return;
    setBusy(true);
    setError(null);
    const next = await updateSummary({
      conversationId,
      summaryId: summary.id,
      action,
      note,
      doctorId: chosen ?? undefined,
    }).catch(() => null);
    setBusy(false);
    if (!next)
      return setError(action === "medicines" ? "noMedicines" : "update");
    setSummary(next);
    onChange(next);
    if (action === "note") setSaved(true);
  }

  return (
    <section
      aria-labelledby="prep-title"
      className="flex min-h-full shrink-0 flex-col gap-4 bg-ground p-4 sm:p-6"
    >
      <div className="sticky -top-4 z-10 -mx-4 -mt-4 flex items-start justify-between gap-2 border-b border-line bg-ground/95 px-4 pt-4 pb-3 backdrop-blur sm:-top-6 sm:-mx-6 sm:-mt-6 sm:px-6 sm:pt-6">
        <div>
          <h3
            id="prep-title"
            className="flex items-center gap-2 font-display text-lg font-bold text-ink"
          >
            <Icon name="share" className="h-5 w-5 text-brand" />
            {t.title}
          </h3>
          <p className="text-sm text-body">{t.intro}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-lg text-body hover:bg-soft"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>

      {making ? (
        <p
          role="status"
          className="flex items-center gap-2 text-sm font-semibold text-brand"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-brand" />
          {t.making}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm font-semibold text-warn"
        >
          {t.errors[error]}
        </p>
      ) : null}

      {summary?.thread && !making ? (
        <ConversationThread
          key={`${summary.id}-${summary.thread.doctorId}-${summary.thread.canWrite}`}
          summaryId={summary.id}
          doctorId={summary.thread.doctorId}
          viewer="patient"
          otherName={summary.thread.doctorName || tThread.doctorTag}
          doctorName={summary.thread.doctorName || tThread.doctorTag}
          initial={summary.thread.messages}
          canWrite={summary.thread.canWrite}
          lang={lang}
          t={tThread}
          tDanger={tDanger}
          lab={lab}
        />
      ) : null}

      {summary && !making ? (
        <>
          <SummaryView
            content={{ ...summary.content, note: "" }}
            t={t}
            contentLang={summary.lang}
          />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-ink">{t.note}</span>
            <textarea
              value={note}
              maxLength={500}
              rows={3}
              onChange={(e) => {
                setNote(e.target.value);
                setSaved(false);
              }}
              placeholder={t.notePlaceholder}
              className="rounded-xl border border-field bg-surface px-3 py-2 text-[0.95rem] text-ink"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || note === summary.content.note}
              onClick={() => act("note")}
              className="min-h-11 rounded-full border border-brand px-4 text-sm font-semibold text-brand hover:bg-soft disabled:opacity-50"
            >
              {t.saveNote}
            </button>
            {saved ? (
              <span className="text-sm text-muted">✓ {t.saved}</span>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
            <p className="text-xs text-body">{t.meds.note}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => act("medicines")}
                className="min-h-11 rounded-full border border-brand px-4 text-sm font-semibold text-brand hover:bg-soft disabled:opacity-50"
              >
                {summary.content.medicineList?.length
                  ? t.meds.update
                  : t.meds.attach}
              </button>
              {summary.content.medicineList?.length ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => act("noMedicines")}
                  className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold text-body hover:border-danger hover:text-danger disabled:opacity-50"
                >
                  {t.meds.remove}
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-xl bg-soft p-3">
            {summary.sharedAt ? (
              <>
                <p className="text-sm font-semibold text-ink">
                  ✅ {t.sharedWith} {summary.doctorName ?? t.history.aDoctor} ·{" "}
                  {dateFmt(summary.sharedAt, lang)}
                </p>
                <p className="text-xs text-muted">
                  {t.stopNote} {t.oneAtATime}
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => act("stop")}
                  className="min-h-11 self-start rounded-full border-2 border-danger px-5 text-sm font-bold text-danger hover:bg-danger/10 disabled:opacity-60"
                >
                  {t.stop}
                </button>
              </>
            ) : doctors.length === 0 ? (
              <p className="text-sm text-body">{t.noDoctor}</p>
            ) : (
              <DoctorPicker
                doctors={doctors}
                specialty={specialty}
                onSpecialty={setSpecialty}
                chosen={chosen}
                onChoose={setChosen}
                t={t}
                tSpecialties={tSpecialties}
                footer={
                  <>
                    <p className="text-sm text-body">{t.notShared}</p>
                    <button
                      type="button"
                      disabled={busy || !chosen}
                      onClick={() => act("share")}
                      className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-5 text-base font-bold text-on-brand hover:bg-aqua disabled:opacity-60"
                    >
                      <Icon name="share" className="h-5 w-5" />
                      {t.shareWith}{" "}
                      {doctors.find((d) => d.id === chosen)?.name ?? "…"}
                    </button>
                  </>
                }
              />
            )}
          </div>
          <AccessHistory lines={summary.history} lang={lang} t={t} />
          <button
            type="button"
            disabled={busy}
            onClick={() => make()}
            className="self-start text-sm font-semibold text-brand underline-offset-4 hover:underline disabled:opacity-60"
          >
            {t.remake}
          </button>
        </>
      ) : null}
    </section>
  );
}

const specialtyName = (
  s: string | null,
  names: Dictionary["joinDoctor"]["specialties"],
) => (s && s in names ? names[s as keyof typeof names] : null);

/** Approved doctors, A to Z, with an optional specialty filter. One is picked with a radio button; nothing is shared yet. */
function DoctorPicker({
  doctors,
  specialty,
  onSpecialty,
  chosen,
  onChoose,
  t,
  tSpecialties,
  footer,
}: {
  doctors: DoctorCard[];
  specialty: string;
  onSpecialty: (s: string) => void;
  chosen: string | null;
  onChoose: (id: string) => void;
  t: T;
  tSpecialties: Dictionary["joinDoctor"]["specialties"];
  footer: React.ReactNode;
}) {
  const options = specialtiesIn(doctors);
  const shown = filterBySpecialty(doctors, specialty);
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-semibold text-ink">
        {t.chooseDoctor}
      </legend>
      <p className="-mt-1 text-xs text-muted">{t.listNote}</p>
      {options.length > 1 ? (
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-ink">{t.specialty}</span>
          <select
            value={specialty}
            onChange={(e) => onSpecialty(e.target.value)}
            className="min-h-11 rounded-xl border border-field bg-surface px-3 text-sm text-ink"
          >
            <option value="all">{t.allSpecialties}</option>
            {options.map((s) => (
              <option key={s} value={s}>
                {specialtyName(s, tSpecialties)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
        {shown.map((d) => (
          <li key={d.id}>
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border bg-surface p-3 ${
                chosen === d.id
                  ? "border-brand ring-2 ring-brand/30"
                  : "border-line hover:border-brand/50"
              }`}
            >
              <input
                type="radio"
                name="doctor"
                value={d.id}
                checked={chosen === d.id}
                onChange={() => onChoose(d.id)}
                className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-brand)]"
              />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{d.name}</span>
                  <CheckedBadge label={t.checked} note={t.checkedNote} />
                </span>
                <span className="text-sm text-body">
                  {[specialtyName(d.specialty, tSpecialties), d.workplace]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {d.languages.length ? (
                  <span className="text-xs text-muted">
                    {t.speaks}:{" "}
                    {d.languages.map((l) => t.langNames[l]).join(", ")}
                  </span>
                ) : null}
                {d.bio ? (
                  <span className="text-sm text-body">{d.bio}</span>
                ) : null}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {footer}
    </fieldset>
  );
}

export function CheckedBadge({ label, note }: { label: string; note: string }) {
  return (
    <span
      title={note}
      className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand"
    >
      <Icon name="shield" className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

/** The database's record of this summary: who it was shared with, who opened it, notes, and when sharing stopped. */
function AccessHistory({
  lines,
  lang,
  t,
}: {
  lines: HistoryLine[];
  lang: Lang;
  t: T;
}) {
  const h = t.history;
  return (
    <section aria-labelledby="history-title" className="flex flex-col gap-2">
      <h4 id="history-title" className="text-sm font-semibold text-ink">
        {h.title}
      </h4>
      {lines.length === 0 ? (
        <p className="text-sm text-muted">{h.none}</p>
      ) : (
        <ol className="flex flex-col gap-1.5 border-l-2 border-tint pl-3">
          {lines.map((line, i) => (
            <li
              key={`${line.kind}-${line.at}-${i}`}
              className="text-sm text-body"
            >
              <span className="font-semibold text-ink">
                {h[line.kind].replace("{d}", line.doctorName ?? h.aDoctor)}
              </span>
              <span className="text-muted"> · {dateFmt(line.at, lang)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
