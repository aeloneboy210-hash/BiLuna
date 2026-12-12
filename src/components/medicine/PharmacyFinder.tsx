"use client";

import { useContext, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import {
  directionsUrl,
  formatDistance,
  type Pharmacy,
} from "@/lib/medicine/pharmacies";
import { MedicineHandlersContext } from "./MedicineClient";

type T = Dictionary["medicine"]["pharmacies"];
type State =
  "idle" | "finding" | "done" | "denied" | "unsupported" | "failed" | "outside";

/** Pharmacies near the person, by distance only. The location is used once and not kept. */
export function PharmacyFinder({ t, lang }: { t: T; lang: Lang }) {
  const [state, setState] = useState<State>("idle");
  const [list, setList] = useState<Pharmacy[]>([]);
  const { pharmacies } = useContext(MedicineHandlersContext);

  function find() {
    if (!("geolocation" in navigator)) return setState("unsupported");
    setState("finding");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const found = await pharmacies(
            pos.coords.latitude,
            pos.coords.longitude,
            lang,
          );
          if (found === "outside") return setState("outside");
          if (!found) return setState("failed");
          setList(found);
          setState("done");
        } catch {
          setState("failed");
        }
      },
      () => setState("denied"),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  }

  const message =
    state === "denied"
      ? t.denied
      : state === "unsupported"
        ? t.unsupported
        : state === "failed"
          ? t.failed
          : state === "outside"
            ? t.outside
            : null;

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={find}
        disabled={state === "finding"}
        className="inline-flex min-h-12 items-center gap-2 self-start rounded-full bg-brand px-6 font-semibold text-on-brand hover:bg-aqua disabled:opacity-60"
      >
        <Icon name="mapPin" className="h-5 w-5" />
        {state === "finding" ? t.finding : t.button}
      </button>
      {message ? (
        <p
          role="alert"
          className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-sm font-semibold text-warn"
        >
          {message}
        </p>
      ) : null}
      {state === "done" ? (
        list.length ? (
          <div role="status" className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-ink">{t.outOfDate}</p>
            <p className="text-xs text-muted">{t.notRanked}</p>
            <ul className="flex flex-col gap-2">
              {list.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="font-semibold text-ink">
                      {p.name || t.noName}
                    </span>
                    <span className="text-sm text-body">
                      {formatDistance(p.distance, lang)}
                      {p.address ? ` · ${p.address}` : ""}
                    </span>
                    {p.allDay ? (
                      <span className="text-xs font-semibold text-ok">
                        {t.allDay}
                      </span>
                    ) : p.hours ? (
                      <span className="text-xs text-muted">
                        {t.hours}: {p.hours}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {p.phone ? (
                      <a
                        href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}
                        className="inline-flex min-h-11 items-center rounded-full border border-brand bg-surface px-4 text-sm font-semibold text-brand hover:bg-soft"
                      >
                        {t.call}
                      </a>
                    ) : null}
                    <a
                      href={directionsUrl(p)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-body hover:border-brand"
                    >
                      {t.directions} ↗
                    </a>
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">{t.source}</p>
          </div>
        ) : (
          <p role="status" className="text-sm text-body">
            {t.none}
          </p>
        )
      ) : null}
    </div>
  );
}
