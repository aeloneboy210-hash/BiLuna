"use client";

import { useState } from "react";
import type { EconomicsDict } from "@/lib/i18n/economics-dict";
import type { Lang } from "@/lib/i18n/lang";
import {
  CHECKED_ON,
  filterPrograms,
  PROGRAMS,
  type AssistanceFilter,
} from "@/lib/economics/assistance";
import { formatDay } from "@/lib/ui/dhaka-time";

const FILTERS: AssistanceFilter[] = ["all", "government", "hospital", "ngo"];

const sourceDate = (d: string, lang: Lang, noDate: string) =>
  !d
    ? noDate
    : /^\d{4}$/.test(d)
      ? lang === "bn"
        ? d.replace(/\d/g, (x) => "০১২৩৪৫৬৭৮৯"[Number(x)])
        : d
      : formatDay(`${d}T12:00:00+06:00`, lang);

/** Financial help programs BiLuna checked, each with who it is for, what it gives, how to apply and its sources. */
export function Assistance({ t, lang }: { t: EconomicsDict; lang: Lang }) {
  const h = t.help;
  const [type, setType] = useState<AssistanceFilter>("all");
  const [village, setVillage] = useState(false);
  const list = filterPrograms(PROGRAMS, type, village);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-body">{h.intro}</p>
      <p
        role="note"
        className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-sm font-semibold text-ink"
      >
        {h.warning} {h.noFee}
      </p>
      <div
        role="radiogroup"
        aria-label={h.intro}
        className="flex flex-wrap gap-2"
      >
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={type === f}
            onClick={() => setType(f)}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${
              type === f
                ? "border-brand bg-brand text-on-brand"
                : "border-line bg-surface text-body hover:border-brand hover:text-brand"
            }`}
          >
            {h.filters[f]}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm text-body">
        <input
          type="checkbox"
          checked={village}
          onChange={(e) => setVillage(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-[var(--color-brand)]"
        />
        {h.village}
      </label>
      {list.length ? (
        <ul className="flex flex-col gap-3">
          {list.map((p) => (
            <li
              key={p.id}
              className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 text-sm"
            >
              <div className="flex flex-col gap-1">
                <h3 className="font-display text-lg font-semibold text-ink">
                  {p.name[lang]}
                </h3>
                <span className="flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-soft px-2 py-0.5 text-xs font-semibold text-brand">
                    {h.types[p.type]}
                  </span>
                  <span className="rounded-full bg-soft px-2 py-0.5 text-xs font-semibold text-body">
                    {h.areas[p.area]}
                  </span>
                </span>
              </div>
              <p className="text-body">
                <b className="text-ink">{h.forWho}:</b> {p.forWho[lang]}
              </p>
              <p className="text-body">
                <b className="text-ink">{h.gives}:</b> {p.gives[lang]}
              </p>
              <p className="text-body">
                <b className="text-ink">{h.apply}:</b> {p.apply[lang]}
              </p>
              {p.caution ? (
                <p className="rounded-lg bg-warn/10 px-2 py-1 text-ink">
                  <b>{h.caution}:</b> {p.caution[lang]}
                </p>
              ) : null}
              <div className="flex flex-col gap-0.5 text-xs text-muted">
                <span className="font-semibold">{h.sources}:</span>
                <ul className="flex flex-col gap-0.5">
                  {p.sources.map((s) => (
                    <li key={s.url}>
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand underline-offset-2 hover:underline"
                      >
                        {s.title} ↗
                      </a>{" "}
                      · {sourceDate(s.date, lang, h.noDate)}
                    </li>
                  ))}
                </ul>
                <span>
                  {h.checked.replace(
                    "{date}",
                    formatDay(`${CHECKED_ON}T12:00:00+06:00`, lang),
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-body">{h.none}</p>
      )}
    </div>
  );
}
