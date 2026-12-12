"use client";

import { useState } from "react";
import type { EconomicsDict } from "@/lib/i18n/economics-dict";
import type { Lang } from "@/lib/i18n/lang";
import { taka, type PriceKind, type PriceLine } from "@/lib/economics/logic";
import { telHref } from "@/lib/navigator/places";
import { formatDay } from "@/lib/ui/dhaka-time";

const input =
  "min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted";
const ORDER: PriceKind[] = ["confirmed", "printed", "reported"];
const badge: Record<PriceKind, string> = {
  confirmed: "bg-ok/15 text-ink",
  printed: "bg-soft text-brand",
  reported: "bg-warn/15 text-ink",
};

/** One medicine's prices in three labelled groups, each with its source and date. Never one blended number. */
export function Prices({
  t,
  lang,
  search,
}: {
  t: EconomicsDict;
  lang: Lang;
  search: (q: string) => Promise<PriceLine[] | null>;
}) {
  const p = t.prices;
  const [q, setQ] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">(
    "idle",
  );
  const [lines, setLines] = useState<PriceLine[]>([]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setState("busy");
    try {
      const res = await search(q.trim());
      if (res === null) return setState("failed");
      setLines(res);
      setState("done");
    } catch {
      setState("failed");
    }
  }

  const fill = (s: string, vars: Record<string, string>) =>
    Object.entries(vars).reduce((acc, [k, v]) => acc.replace(`{${k}}`, v), s);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-body">{p.intro}</p>
      <form
        onSubmit={submit}
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
      >
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-semibold text-ink">
          {p.label}
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={60}
            placeholder={p.placeholder}
            className={`${input} font-normal`}
          />
        </label>
        <button
          type="submit"
          disabled={state === "busy"}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-on-brand hover:bg-aqua disabled:opacity-60"
        >
          {state === "busy" ? p.searching : p.search}
        </button>
      </form>
      {state === "failed" ? (
        <p role="alert" className="text-sm font-semibold text-warn">
          {p.failed}
        </p>
      ) : null}
      {state === "done" ? (
        lines.length ? (
          <div role="status" className="flex flex-col gap-4">
            <p className="text-sm font-semibold text-ink">{p.billNote}</p>
            {ORDER.map((kind) => {
              const group = lines.filter((l) => l.kind === kind);
              if (!group.length) return null;
              return (
                <section
                  key={kind}
                  aria-label={p.kinds[kind].title}
                  className="flex flex-col gap-2"
                >
                  <h3 className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${badge[kind]}`}
                    >
                      {p.kinds[kind].title}
                    </span>
                  </h3>
                  <p className="text-xs text-muted">{p.kinds[kind].note}</p>
                  {kind === "confirmed" ? (
                    <p className="text-xs text-muted">{p.notRanked}</p>
                  ) : null}
                  <ul className="flex flex-col gap-2">
                    {group.map((l, i) => {
                      const tel = l.pharmacy?.phone
                        ? telHref(l.pharmacy.phone)
                        : null;
                      return (
                        <li
                          key={`${kind}-${i}`}
                          className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <span className="font-semibold text-ink">
                              {l.name}
                              {l.unit ? (
                                <span className="font-normal text-body">
                                  {" "}
                                  · {l.unit}
                                </span>
                              ) : null}
                            </span>
                            {l.pharmacy ? (
                              <span className="text-body">
                                {l.pharmacy.name} · {l.pharmacy.area} ·{" "}
                                {l.pharmacy.inStock ? p.inStock : p.outOfStock}
                              </span>
                            ) : null}
                            <span className="text-xs text-muted">
                              {kind === "reported"
                                ? `${fill(p.people, { n: String(l.people ?? 0) })} · ${p.lastYear}`
                                : `${fill(p.source, { s: l.source })}${l.date ? ` · ${fill(kind === "printed" ? p.seen : p.updated, { date: formatDay(l.date.length === 10 ? `${l.date}T12:00:00+06:00` : l.date, lang) })}` : ""}`}
                            </span>
                          </div>
                          <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
                            <span className="text-base font-bold text-ink">
                              {kind === "reported" && l.price !== null
                                ? fill(p.typical, { p: taka(l.price, lang) })
                                : l.price !== null
                                  ? taka(l.price, lang)
                                  : "—"}
                            </span>
                            {kind === "reported" &&
                            l.low !== undefined &&
                            l.high !== undefined ? (
                              <span className="text-xs text-muted">
                                {fill(p.range, {
                                  low: taka(l.low, lang),
                                  high: taka(l.high, lang),
                                })}
                              </span>
                            ) : null}
                            {tel ? (
                              <a
                                href={tel}
                                className="inline-flex min-h-11 items-center rounded-full border border-brand px-3 text-xs font-semibold text-brand hover:bg-soft"
                              >
                                {p.call}
                              </a>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        ) : (
          <p role="status" className="text-sm text-body">
            {p.none}
          </p>
        )
      ) : null}
    </div>
  );
}
