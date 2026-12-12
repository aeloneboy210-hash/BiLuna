"use client";

import { useContext, useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Attachment } from "@/lib/health/attachment";
import { prepareAttachment } from "@/lib/health/attachment-client";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Draft } from "@/lib/medicine/prescription";
import { inputClass, MedicineHandlersContext } from "./MedicineClient";

type T = Dictionary["medicine"];
type RxError = keyof T["rx"]["errors"];

/** Where the chat leaves what it read, for the Medicine page to show for checking. Small: no photo, only the list. */
export const RX_HANDOFF_KEY = "biluna.rx.drafts";
export type RxHandoff = { drafts: Draft[]; unreadable: number; at: number };

const button =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-60";
const primary = `${button} border-brand bg-brand px-6 text-on-brand hover:bg-aqua`;
const secondary = `${button} border-line bg-surface text-body hover:border-brand`;

/**
 * "Add from prescription photo": BiLuna reads the photo, fills in every medicine with its reminder times, and the
 * patient checks the list and taps Save. Lines BiLuna was unsure of start unticked; unreadable lines are left out.
 */
export function PrescriptionImport({
  t,
  onDone,
}: {
  t: T;
  onDone?: () => void;
}) {
  const { readRx, saveDrafts } = useContext(MedicineHandlersContext);
  const r = t.rx;
  const [open, setOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [unreadable, setUnreadable] = useState(0);
  const [error, setError] = useState<RxError | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [saving, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  // A prescription read in the chat arrives here to be checked and saved.
  useEffect(() => {
    let handoff: RxHandoff | null = null;
    try {
      const raw = window.sessionStorage.getItem(RX_HANDOFF_KEY);
      if (raw) {
        window.sessionStorage.removeItem(RX_HANDOFF_KEY);
        handoff = JSON.parse(raw) as RxHandoff;
      }
    } catch {
      handoff = null;
    }
    if (
      !handoff ||
      !Array.isArray(handoff.drafts) ||
      Date.now() - Number(handoff.at) > 30 * 60_000
    )
      return;
    const h = handoff;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of browser-only storage after hydration
    setOpen(true);
    setDrafts(h.drafts.slice(0, 15));
    setUnreadable(Number(h.unreadable) || 0);
    window.setTimeout(
      () => box.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      300,
    );
  }, []);

  async function onFile(f: File | undefined) {
    setError(null);
    setSaved(null);
    if (!f) return;
    setReading(true);
    try {
      const ready: Attachment | "fileType" | "fileSize" =
        await prepareAttachment(f, f.name || "prescription.jpg");
      if (typeof ready === "string") return setError(ready);
      const res = await readRx(ready);
      if (!res.ok) return setError(res.error);
      setDrafts(res.drafts);
      setUnreadable(res.unreadable);
    } catch {
      setError("error");
    } finally {
      setReading(false);
    }
  }

  const update = (key: string, change: Partial<Draft>) =>
    setDrafts((ds) =>
      ds ? ds.map((d) => (d.key === key ? { ...d, ...change } : d)) : ds,
    );
  const chosen = (drafts ?? []).filter((d) => d.include && d.name.trim());

  function save() {
    setError(null);
    start(async () => {
      const n = await saveDrafts(chosen);
      if (n === null || n < chosen.length) setError("save");
      if (n) {
        setSaved(n);
        setDrafts(null);
        setUnreadable(0);
        onDone?.();
      }
    });
  }

  return (
    <div
      ref={box}
      id="rx"
      className="flex scroll-mt-24 flex-col gap-3 rounded-2xl border-2 border-brand/40 bg-tint/40 p-4"
    >
      {!open && !drafts ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`${primary} self-start`}
        >
          <Icon name="camera" className="h-5 w-5" />
          {r.button}
        </button>
      ) : null}
      {open && !drafts ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-bold text-ink">{r.button}</p>
          <p className="text-sm text-body">{r.intro}</p>
          <div className="flex flex-wrap gap-2">
            <label className={`${primary} cursor-pointer`}>
              <Icon name="camera" className="h-5 w-5" />
              {r.camera}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={reading}
                className="sr-only"
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
            </label>
            <label className={`${secondary} cursor-pointer`}>
              {r.choose}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                disabled={reading}
                className="sr-only"
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
            </label>
          </div>
        </div>
      ) : null}
      {reading ? (
        <p
          role="status"
          className="flex items-center gap-2 text-sm font-semibold text-brand"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-brand" />
          {r.reading}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-sm font-semibold text-warn"
        >
          {r.errors[error]}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="text-sm font-semibold text-ok">
          ✓ {r.saved.replace("{n}", String(saved))}
        </p>
      ) : null}

      {drafts ? (
        <div className="flex flex-col gap-3">
          <p className="text-base font-bold text-ink">{r.title}</p>
          <p className="text-sm text-body">{r.check}</p>
          <ul className="flex flex-col gap-3">
            {drafts.map((d) => (
              <li
                key={d.key}
                className={`flex flex-col gap-3 rounded-2xl border bg-surface p-4 ${d.include ? "border-brand/50" : "border-line opacity-90"}`}
              >
                <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={d.include}
                    onChange={(e) =>
                      update(d.key, { include: e.target.checked })
                    }
                    className="h-5 w-5 accent-[var(--color-brand)]"
                  />
                  {r.include}
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
                    {t.fields.name}
                    <input
                      value={d.name}
                      maxLength={80}
                      onChange={(e) => update(d.key, { name: e.target.value })}
                      className={inputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
                    {t.fields.strength}
                    <input
                      value={d.strength}
                      maxLength={40}
                      onChange={(e) =>
                        update(d.key, { strength: e.target.value })
                      }
                      className={inputClass}
                    />
                  </label>
                </div>
                {d.alternative ? (
                  <p className="text-xs text-warn">
                    {r.orMaybe.replace("{alt}", d.alternative)}
                  </p>
                ) : null}
                {d.ingredient ? (
                  <p className="text-sm text-body">
                    {t.fields.ingredient}:{" "}
                    <span className="font-semibold text-ink">
                      {d.ingredient}
                    </span>
                    {d.ingredientFromBrand ? (
                      <span className="text-xs text-muted">
                        {" "}
                        ({r.fromBrand})
                      </span>
                    ) : null}
                  </p>
                ) : null}
                {d.instructions ? (
                  <div className="rounded-xl bg-soft px-3 py-2">
                    <span className="block text-xs font-semibold text-muted">
                      {t.asWritten}
                    </span>
                    <span className="text-sm text-ink">{d.instructions}</span>
                  </div>
                ) : null}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-muted">
                    {r.times} · {d.unitsPerDose} {r.perDose}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {d.times.map((time, i) => (
                      <span
                        key={`${i}-${time}`}
                        className="flex items-center gap-1"
                      >
                        <input
                          type="time"
                          value={time}
                          aria-label={`${r.times} ${i + 1}`}
                          onChange={(e) =>
                            update(d.key, {
                              times: d.times.map((x, j) =>
                                j === i ? e.target.value : x,
                              ),
                            })
                          }
                          className={`${inputClass} w-32`}
                        />
                        <button
                          type="button"
                          aria-label={t.fields.removeTime}
                          onClick={() =>
                            update(d.key, {
                              times: d.times.filter((_, j) => j !== i),
                            })
                          }
                          className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-soft hover:text-danger"
                        >
                          <Icon name="trash" className="h-4 w-4" />
                        </button>
                      </span>
                    ))}
                    {d.times.length < 6 ? (
                      <button
                        type="button"
                        onClick={() =>
                          update(d.key, { times: [...d.times, "12:00"] })
                        }
                        className={`${button} border-dashed border-brand bg-surface text-brand`}
                      >
                        + {t.fields.addTime}
                      </button>
                    ) : null}
                  </div>
                  <span className="text-xs text-body">
                    {d.endsOn ? r.endsOn.replace("{date}", d.endsOn) : r.noEnd}
                  </span>
                </div>
                {d.checks.map((c) => (
                  <p
                    key={c}
                    className="flex gap-2 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-sm text-ink"
                  >
                    <Icon
                      name="alert"
                      className="mt-0.5 h-4 w-4 shrink-0 text-warn"
                    />
                    {r.checks[c]}
                  </p>
                ))}
              </li>
            ))}
          </ul>
          {unreadable ? (
            <p className="text-sm font-semibold text-ink">
              {r.unreadable.replace("{n}", String(unreadable))}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving || chosen.length === 0}
              onClick={save}
              className={primary}
            >
              {saving ? t.saving : r.save.replace("{n}", String(chosen.length))}
            </button>
            <button
              type="button"
              onClick={() => {
                setDrafts(null);
                setOpen(false);
              }}
              className={secondary}
            >
              {r.cancel}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
