"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { NavigatorDict } from "@/lib/i18n/navigator-dict";
import type { Lang } from "@/lib/i18n/lang";
import { directionsUrl, formatDistance } from "@/lib/medicine/pharmacies";
import {
  CARE_KINDS,
  filterPlaces,
  telHref,
  type CareKind,
  type CarePlace,
  type CareSearch,
} from "@/lib/navigator/places";
import { formatDay, formatDhaka } from "@/lib/ui/dhaka-time";

export type CareResult =
  | { places: CarePlace[]; at: string; area: string | null }
  | "outside"
  | "noArea"
  | null;

export type FindHandlers = {
  near: (
    lat: number,
    lon: number,
    search: CareSearch,
    lang: Lang,
  ) => Promise<CareResult>;
  inArea: (area: string, search: CareSearch, lang: Lang) => Promise<CareResult>;
  save?: (p: CarePlace) => Promise<string | null>;
};

type State =
  | "idle"
  | "finding"
  | "done"
  | "denied"
  | "unsupported"
  | "failed"
  | "outside"
  | "noArea";

const fill = (s: string, k: string, v: string) => s.replace(`{${k}}`, v);

/**
 * Places of care near the person or near an area they type, by distance only. The phone's location is used once to
 * search and is not kept. In emergency mode the list is hospitals only, below the 999 card.
 */
export function FindCare({
  t,
  lang,
  mode,
  handlers,
  defaultArea,
  defaultWheelchair,
  savedRefs,
  onSaved,
}: {
  t: NavigatorDict;
  lang: Lang;
  mode: "find" | "emergency";
  handlers: FindHandlers;
  defaultArea: string | null;
  defaultWheelchair: boolean;
  savedRefs: ReadonlySet<string>;
  onSaved?: (p: CarePlace, id: string) => void;
}) {
  const f = t.find;
  const [kind, setKind] = useState<CareKind>("hospital");
  const [area, setArea] = useState(defaultArea ?? "");
  const [wheelchair, setWheelchair] = useState(defaultWheelchair);
  const [state, setState] = useState<State>("idle");
  const [result, setResult] = useState<{
    places: CarePlace[];
    at: string;
    area: string | null;
  } | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [savedNow, setSavedNow] = useState<Set<string>>(new Set());
  const search: CareSearch = mode === "emergency" ? "emergency" : kind;

  function take(r: CareResult) {
    if (r === "outside") return setState("outside");
    if (r === "noArea") return setState("noArea");
    if (!r) return setState("failed");
    setResult(r);
    setState("done");
  }

  function nearMe() {
    if (!("geolocation" in navigator)) return setState("unsupported");
    setState("finding");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          take(
            await handlers.near(
              pos.coords.latitude,
              pos.coords.longitude,
              search,
              lang,
            ),
          );
        } catch {
          setState("failed");
        }
      },
      () => setState("denied"),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  }

  async function inArea(e: React.FormEvent) {
    e.preventDefault();
    if (area.trim().length < 2) return setState("noArea");
    setState("finding");
    try {
      take(await handlers.inArea(area, search, lang));
    } catch {
      setState("failed");
    }
  }

  async function save(p: CarePlace) {
    if (!handlers.save) return;
    setSaving(p.id);
    setSaveError(false);
    try {
      const id = await handlers.save(p);
      if (id) {
        setSavedNow((s) => new Set(s).add(p.id));
        onSaved?.(p, id);
      } else setSaveError(true);
    } catch {
      setSaveError(true);
    }
    setSaving(null);
  }

  const message =
    state === "denied"
      ? f.denied
      : state === "unsupported"
        ? f.unsupported
        : state === "failed"
          ? f.failed
          : state === "outside"
            ? f.outside
            : state === "noArea"
              ? f.noArea
              : null;
  const shown = result ? filterPlaces(result.places, { wheelchair }) : [];
  const busy = state === "finding";

  return (
    <div className="flex flex-col gap-4">
      {mode === "find" ? (
        <div
          role="radiogroup"
          aria-label={f.useLocation}
          className="flex flex-wrap gap-2"
        >
          {CARE_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => {
                setKind(k);
                setResult(null);
                setState("idle");
              }}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${
                kind === k
                  ? "border-brand bg-brand text-on-brand"
                  : "border-line bg-surface text-body hover:border-brand hover:text-brand"
              }`}
            >
              {t.kinds[k]}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
        <button
          type="button"
          onClick={nearMe}
          disabled={busy}
          className="inline-flex min-h-12 items-center gap-2 self-start rounded-full bg-brand px-6 font-semibold text-on-brand hover:bg-aqua disabled:opacity-60"
        >
          <Icon name="mapPin" className="h-5 w-5" />
          {busy
            ? f.finding
            : mode === "emergency"
              ? t.emergency.show
              : f.useLocation}
        </button>
        <form
          onSubmit={inArea}
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
        >
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-semibold text-ink">
            {f.orArea}
            <input
              value={area}
              onChange={(e) => setArea(e.target.value)}
              maxLength={80}
              placeholder={f.areaPlaceholder}
              className="min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[0.95rem] font-normal text-ink placeholder:text-muted"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-brand bg-surface px-5 text-sm font-semibold text-brand hover:bg-soft disabled:opacity-60"
          >
            {f.searchArea}
          </button>
        </form>
        <label className="flex items-center gap-2 text-sm text-body">
          <input
            type="checkbox"
            checked={wheelchair}
            onChange={(e) => setWheelchair(e.target.checked)}
            className="h-5 w-5 accent-[var(--color-brand)]"
          />
          {f.wheelchair}
        </label>
      </div>

      {message ? (
        <p
          role="alert"
          className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-sm font-semibold text-warn"
        >
          {message}
        </p>
      ) : null}

      {state === "done" && result ? (
        <div role="status" className="flex flex-col gap-2">
          {result.area ? (
            <p className="text-sm font-semibold text-ink">
              {fill(f.near, "area", result.area)}
            </p>
          ) : null}
          <p className="text-sm font-semibold text-ink">{f.outOfDate}</p>
          <p className="text-xs text-muted">
            {f.notRanked} {f.notConfirmed}
          </p>
          {mode === "emergency" ? (
            <p className="text-xs text-muted">{t.emergency.nearestNote}</p>
          ) : null}
          {saveError ? (
            <p role="alert" className="text-sm font-semibold text-warn">
              {f.saveFailed}
            </p>
          ) : null}
          {shown.length ? (
            <ul className="flex flex-col gap-2">
              {shown.map((p) => {
                const tel = telHref(p.phone);
                const isSaved = savedRefs.has(p.id) || savedNow.has(p.id);
                return (
                  <li
                    key={p.id}
                    className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-semibold text-ink">{p.name}</span>
                      <span className="text-sm text-body">
                        {t.kindOne[p.kind]} · {formatDistance(p.distance, lang)}
                        {p.address ? ` · ${p.address}` : ""}
                      </span>
                      <span className="flex flex-wrap gap-1.5 pt-1">
                        {p.emergency === "yes" ? (
                          <span className="rounded-full bg-danger/10 px-2 py-0.5 text-xs font-semibold text-danger">
                            {f.emergencyListed}
                          </span>
                        ) : null}
                        {p.allDay ? (
                          <span className="rounded-full bg-ok/15 px-2 py-0.5 text-xs font-semibold text-ink">
                            {f.allDay}
                          </span>
                        ) : null}
                        {p.wheelchair === "yes" ||
                        p.wheelchair === "limited" ? (
                          <span className="rounded-full bg-soft px-2 py-0.5 text-xs font-semibold text-brand">
                            ♿{" "}
                            {p.wheelchair === "yes"
                              ? f.wheelchairYes
                              : f.wheelchairLimited}
                          </span>
                        ) : null}
                      </span>
                      {!p.allDay && p.hours ? (
                        <span className="text-xs text-muted">
                          {f.hours}: {p.hours}
                        </span>
                      ) : null}
                      <span className="text-xs text-muted">
                        {p.mapDate
                          ? fill(f.mapDate, "date", formatDay(p.mapDate, lang))
                          : f.noMapDate}
                      </span>
                      {!tel ? (
                        <span className="text-xs text-muted">{f.noPhone}</span>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {tel ? (
                        <a
                          href={tel}
                          className="inline-flex min-h-11 items-center rounded-full border border-brand bg-surface px-4 text-sm font-semibold text-brand hover:bg-soft"
                        >
                          {f.call}
                        </a>
                      ) : null}
                      <a
                        href={directionsUrl(p)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-body hover:border-brand"
                      >
                        {f.directions} ↗
                      </a>
                      {handlers.save ? (
                        <button
                          type="button"
                          onClick={() => save(p)}
                          disabled={isSaved || saving === p.id}
                          aria-pressed={isSaved}
                          className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-body hover:border-brand disabled:opacity-70"
                        >
                          {isSaved ? `★ ${f.saved}` : `☆ ${f.save}`}
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-body">
              {result.places.length && wheelchair ? f.noneWheelchair : f.none}
            </p>
          )}
          <p className="text-xs text-muted">
            {fill(f.source, "time", formatDhaka(result.at, lang))}
          </p>
        </div>
      ) : null}
    </div>
  );
}
