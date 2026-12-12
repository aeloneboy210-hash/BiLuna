"use client";

import { useEffect, useState } from "react";
import type { NavigatorDict } from "@/lib/i18n/navigator-dict";
import type { Lang } from "@/lib/i18n/lang";
import { directionsUrl } from "@/lib/medicine/pharmacies";
import {
  isPast,
  sortJourney,
  type Appointment,
  type NavPrefs,
  type SavedPlace,
} from "@/lib/navigator/logic";
import { telHref } from "@/lib/navigator/places";
import { formatDay, formatDhaka } from "@/lib/ui/dhaka-time";

export type MyCareHandlers = {
  cancel: (id: string) => Promise<Appointment[] | null>;
  forget: (id: string) => Promise<boolean>;
  savePrefs: (area: string, wheelchair: boolean) => Promise<boolean>;
};

const SEEN_KEY = "biluna-nav-seen";
const input =
  "min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted";
const statusClass: Record<Appointment["status"], string> = {
  requested: "bg-warn/15 text-ink",
  confirmed: "bg-ok/15 text-ink",
  declined: "bg-danger/10 text-danger",
  cancelled: "bg-soft text-body",
};

/** The person's journey: doctors' answers, their requests, saved places and doctors, and their Navigator settings. */
export function MyCare({
  t,
  lang,
  appointments,
  places,
  prefs,
  news,
  handlers,
  onAppointments,
  onForgot,
  onSeen,
}: {
  t: NavigatorDict;
  lang: Lang;
  appointments: Appointment[];
  places: SavedPlace[];
  prefs: NavPrefs;
  news: Appointment[];
  handlers: MyCareHandlers;
  onAppointments: (list: Appointment[]) => void;
  onForgot: (id: string) => void;
  onSeen: () => void;
}) {
  const m = t.mine;
  const [cancelError, setCancelError] = useState(false);
  const [area, setArea] = useState(prefs.area ?? "");
  const [wheelchair, setWheelchair] = useState(prefs.wheelchair);
  const [prefsState, setPrefsState] = useState<
    "idle" | "saving" | "saved" | "failed"
  >("idle");
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const dayPart = (a: Appointment) =>
    m.asked
      .replace("{day}", formatDay(`${a.preferredDay}T12:00:00+06:00`, lang))
      .replace("{part}", t.form.parts[a.preferredPart]);

  async function cancel(id: string) {
    if (!window.confirm(m.cancelConfirm)) return;
    setCancelError(false);
    const next = await handlers.cancel(id).catch(() => null);
    if (next) onAppointments(next);
    else setCancelError(true);
  }

  async function savePrefs(e: React.FormEvent) {
    e.preventDefault();
    setPrefsState("saving");
    const ok = await handlers.savePrefs(area, wheelchair).catch(() => false);
    setPrefsState(ok ? "saved" : "failed");
  }

  return (
    <div className="flex flex-col gap-6">
      {!online ? (
        <p
          role="status"
          className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-sm font-semibold text-ink"
        >
          {m.offline}
        </p>
      ) : null}

      <section aria-labelledby="news-title" className="flex flex-col gap-2">
        <h2 id="news-title" className="text-lg font-semibold text-ink">
          {m.news}
        </h2>
        {news.length ? (
          <>
            <ul className="flex flex-col gap-2">
              {news.map((a) => (
                <li
                  key={a.id}
                  className="rounded-xl border border-brand/30 bg-tint/40 p-3 text-sm text-ink"
                >
                  <b>{a.doctorName}</b> · {m.status[a.status]}
                  {a.status === "confirmed" && a.confirmedFor
                    ? ` · ${formatDhaka(a.confirmedFor, lang)}`
                    : ""}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={onSeen}
              className="min-h-11 self-start rounded-full border border-line bg-surface px-4 text-sm font-semibold text-body hover:border-brand"
            >
              {m.seen}
            </button>
          </>
        ) : (
          <p className="text-sm text-body">{m.newsNone}</p>
        )}
      </section>

      <section aria-labelledby="requests-title" className="flex flex-col gap-2">
        <h2 id="requests-title" className="text-lg font-semibold text-ink">
          {m.requests}
        </h2>
        {cancelError ? (
          <p role="alert" className="text-sm font-semibold text-warn">
            {m.cancelFailed}
          </p>
        ) : null}
        {appointments.length ? (
          <ul className="flex flex-col gap-2">
            {sortJourney(appointments).map((a) => (
              <li
                key={a.id}
                className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface p-4 text-sm"
              >
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <b className="text-ink">{a.doctorName}</b>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusClass[a.status]}`}
                  >
                    {m.status[a.status]}
                  </span>
                </span>
                {a.workplace ? (
                  <span className="text-body">{a.workplace}</span>
                ) : null}
                {a.status === "confirmed" && a.confirmedFor ? (
                  <span className="font-semibold text-ink">
                    {m.for}: {formatDhaka(a.confirmedFor, lang)} ·{" "}
                    {t.form.modes[a.mode]}
                    {isPast(a) ? (
                      <span className="ml-2 font-normal text-muted">
                        ({m.past})
                      </span>
                    ) : null}
                  </span>
                ) : (
                  <span className="text-body">
                    {dayPart(a)} · {t.form.modes[a.mode]}
                  </span>
                )}
                <span className="whitespace-pre-wrap text-body">
                  “{a.reason}”
                </span>
                {a.doctorNote ? (
                  <span className="text-ink">
                    <b>{m.doctorNote}:</b> {a.doctorNote}
                  </span>
                ) : null}
                {(a.status === "requested" ||
                  (a.status === "confirmed" && !isPast(a))) &&
                online ? (
                  <button
                    type="button"
                    onClick={() => cancel(a.id)}
                    className="min-h-11 self-start rounded-full px-3 text-sm font-semibold text-danger hover:bg-danger/10"
                  >
                    {m.cancel}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-body">{m.requestsNone}</p>
        )}
      </section>

      <section aria-labelledby="places-title" className="flex flex-col gap-2">
        <h2 id="places-title" className="text-lg font-semibold text-ink">
          {m.places}
        </h2>
        {places.length ? (
          <ul className="flex flex-col gap-2">
            {places.map((p) => {
              const tel = p.phone ? telHref(p.phone) : null;
              return (
                <li
                  key={p.id}
                  className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="font-semibold text-ink">{p.name}</span>
                    <span className="text-sm text-body">
                      {t.kindOne[p.kind]}
                      {p.address ? ` · ${p.address}` : ""}
                    </span>
                    {p.emergency ? (
                      <span className="text-xs font-semibold text-danger">
                        {t.find.emergencyListed}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {tel ? (
                      <a
                        href={tel}
                        className="inline-flex min-h-11 items-center rounded-full border border-brand bg-surface px-4 text-sm font-semibold text-brand hover:bg-soft"
                      >
                        {t.find.call}
                      </a>
                    ) : null}
                    {p.lat !== null && p.lon !== null ? (
                      <a
                        href={directionsUrl({ lat: p.lat, lon: p.lon })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-body hover:border-brand"
                      >
                        {t.find.directions} ↗
                      </a>
                    ) : null}
                    {online ? (
                      <button
                        type="button"
                        onClick={async () => {
                          if (await handlers.forget(p.id).catch(() => false))
                            onForgot(p.id);
                        }}
                        className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-body hover:bg-soft"
                      >
                        {m.forget}
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-body">{m.placesNone}</p>
        )}
        <p className="text-xs text-muted">{m.offlineReady}</p>
      </section>

      <section aria-labelledby="prefs-title" className="flex flex-col gap-2">
        <h2 id="prefs-title" className="text-lg font-semibold text-ink">
          {m.prefs}
        </h2>
        <form
          onSubmit={savePrefs}
          className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
        >
          <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
            {m.prefsArea}
            <input
              value={area}
              onChange={(e) => setArea(e.target.value)}
              maxLength={80}
              placeholder={t.find.areaPlaceholder}
              className={`${input} font-normal`}
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-body">
            <input
              type="checkbox"
              checked={wheelchair}
              onChange={(e) => setWheelchair(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-[var(--color-brand)]"
            />
            {m.prefsWheelchair}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={prefsState === "saving" || !online}
              className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-on-brand hover:bg-aqua disabled:opacity-60"
            >
              {m.prefsSave}
            </button>
            {prefsState === "saved" ? (
              <span role="status" className="text-sm font-semibold text-ok">
                ✓ {m.prefsSaved}
              </span>
            ) : prefsState === "failed" ? (
              <span role="alert" className="text-sm font-semibold text-warn">
                {m.prefsFailed}
              </span>
            ) : null}
          </div>
        </form>
      </section>
    </div>
  );
}

/** When the person last marked doctors' answers as seen, kept on this device only. */
export function readSeen(): string | null {
  try {
    return window.localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

export function writeSeen(iso: string) {
  try {
    window.localStorage.setItem(SEEN_KEY, iso);
  } catch {}
  window.dispatchEvent(new Event(SEEN_EVENT));
}

const SEEN_EVENT = "biluna-nav-seen";

/** Tells a page when "seen" changes, here or in another tab. */
export function subscribeSeen(onChange: () => void): () => void {
  window.addEventListener(SEEN_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SEEN_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
