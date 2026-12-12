"use client";

import Link from "next/link";
import { useState } from "react";
import { useChatUI } from "@/components/frame/chat-ui";
import { Icon } from "@/components/ui/Icon";
import { addMedicineFromChatAction } from "@/lib/assistant/actions";
import { FEATURE_HREF, type Card } from "@/lib/assistant/intent";
import { taka } from "@/lib/economics/logic";
import type { AssistantDict } from "@/lib/i18n/assistant-dict";
import type { Lang } from "@/lib/i18n/lang";
import { directionsUrl, formatDistance } from "@/lib/medicine/pharmacies";
import { telHref } from "@/lib/navigator/places";
import { askPharmacistAction } from "@/lib/pharmacy/actions";
import { formatDay, formatDhaka } from "@/lib/ui/dhaka-time";

const box =
  "mt-2 flex flex-col gap-2 rounded-2xl border border-brand/25 bg-tint/30 p-3 text-sm";
const linkBtn =
  "inline-flex min-h-10 items-center gap-1.5 self-start rounded-full border border-brand bg-surface px-3 text-sm font-semibold text-brand hover:bg-soft";
const solidBtn =
  "inline-flex min-h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-aqua disabled:opacity-60";
const note = "text-xs text-muted";
const day = (d: string | null, lang: Lang) =>
  d ? formatDay(d.length === 10 ? `${d}T12:00:00+06:00` : d, lang) : "";

/** The result of a request, shown under BiLuna's short line: what the feature found, and a way to open it. */
export function ChatCard({
  card,
  t,
  lang,
  live,
}: {
  card: Card;
  t: AssistantDict;
  lang: Lang;
  live: boolean;
}) {
  const ui = useChatUI();
  switch (card.kind) {
    case "prices":
      return (
        <div className={box}>
          {card.lines.length ? (
            <ul className="flex flex-col gap-1.5">
              {card.lines.map((l, i) => (
                <li
                  key={i}
                  className="flex items-start justify-between gap-2 rounded-xl bg-surface px-3 py-2"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold text-ink">{l.name}</span>
                    <span className={note}>
                      {t.kinds[l.kind]}
                      {l.where ? ` · ${l.where}` : ""}
                      {l.kind === "reported"
                        ? ` · ${t.last12}`
                        : l.date
                          ? ` · ${day(l.date, lang)}`
                          : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-bold text-ink">
                    {l.price !== null ? taka(l.price, lang) : "—"}
                    {l.kind === "reported" ? (
                      <span className="block text-xs font-normal text-muted">
                        {t.typical}
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body">{t.noPrices}</p>
          )}
          <p className={note}>{t.billNote}</p>
          <Link href={FEATURE_HREF.prices} className={linkBtn}>
            {t.allPrices} →
          </Link>
        </div>
      );
    case "places":
      return (
        <div className={box}>
          {card.places.length ? (
            <ul className="flex flex-col gap-1.5">
              {card.places.map((p, i) => {
                const tel = telHref(p.phone);
                return (
                  <li
                    key={i}
                    className="flex flex-col gap-1 rounded-xl bg-surface px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="font-semibold text-ink">{p.name}</span>
                      <span className={note}>
                        {formatDistance(p.distance, lang)}
                        {p.emergency ? ` · ${t.emergencyListed}` : ""}
                      </span>
                    </span>
                    <span className="flex shrink-0 gap-1.5">
                      {tel ? (
                        <a href={tel} className={linkBtn}>
                          {t.call}
                        </a>
                      ) : null}
                      <a
                        href={directionsUrl(p)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={linkBtn}
                      >
                        {t.directions} ↗
                      </a>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-body">{t.noPlaces}</p>
          )}
          <p className={note}>
            {t.mapNote} {formatDhaka(card.at, lang)}
          </p>
          <Link href="/patient/navigator?tab=find" className={linkBtn}>
            {t.openNavigator} →
          </Link>
        </div>
      );
    case "find":
      return (
        <div className={box}>
          <Link
            href={
              card.search === "hospital"
                ? "/patient/navigator?tab=find"
                : "/patient/navigator?tab=find"
            }
            className={linkBtn}
          >
            <Icon name="mapPin" className="h-4 w-4" />
            {t.useLocation}
          </Link>
          <p className={note}>{t.mapNote}</p>
        </div>
      );
    case "doctors":
      return (
        <div className={box}>
          {card.doctors.length ? (
            <ul className="flex flex-col gap-1.5">
              {card.doctors.map((d) => (
                <li
                  key={d.id}
                  className="flex flex-col rounded-xl bg-surface px-3 py-2"
                >
                  <span className="font-semibold text-ink">{d.name}</span>
                  <span className={note}>
                    {[d.workplace, t.checked].filter(Boolean).join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body">{t.noDoctors}</p>
          )}
          <Link href={FEATURE_HREF.doctors} className={linkBtn}>
            {t.askAppointment} →
          </Link>
        </div>
      );
    case "doses":
      return (
        <div className={box}>
          {card.next ? (
            <p className="font-semibold text-ink">
              ⏰ {t.next}: {card.next.name} · {card.next.slot}
            </p>
          ) : null}
          {card.rows.length ? (
            <ul className="flex flex-col gap-1">
              {card.rows.map((r, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between rounded-xl bg-surface px-3 py-1.5"
                >
                  <span className="text-ink">
                    {r.slot} · {r.name}
                  </span>
                  <span className={note}>
                    {r.status ? (t.status[r.status] ?? r.status) : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body">{t.noDoses}</p>
          )}
          <Link href={FEATURE_HREF.medicine} className={linkBtn}>
            {t.openMedicine} →
          </Link>
        </div>
      );
    case "confirm_medicine":
      return <ConfirmMedicine card={card} t={t} live={live} />;
    case "confirm_pharmacist":
      return <ConfirmPharmacist card={card} t={t} lang={lang} live={live} />;
    case "stock":
      return (
        <div className={box}>
          {card.hits.length ? (
            <ul className="flex flex-col gap-1.5">
              {card.hits.map((h, i) => {
                const tel = h.phone ? telHref(h.phone) : null;
                return (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="font-semibold text-ink">
                        {h.pharmacy} · {h.area}
                      </span>
                      <span className={note}>
                        {h.name} · {h.inStock ? t.inStock : t.outOfStock} ·{" "}
                        {day(h.updatedAt, lang)}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {h.price !== null ? (
                        <b className="text-ink">{taka(h.price, lang)}</b>
                      ) : null}
                      {tel ? (
                        <a href={tel} className={linkBtn}>
                          {t.call}
                        </a>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-body">{t.noStock}</p>
          )}
          <p className={note}>{t.stockNote}</p>
        </div>
      );
    case "dgda":
      return (
        <div className={box}>
          {card.rows.length ? (
            <ul className="flex flex-col gap-1.5">
              {card.rows.map((r, i) => (
                <li
                  key={i}
                  className="flex flex-col rounded-xl bg-surface px-3 py-2"
                >
                  <span className="font-semibold text-ink">
                    {r.tradeName}
                    {r.form ? (
                      <span className="font-normal text-body"> · {r.form}</span>
                    ) : null}
                  </span>
                  <span className={note}>
                    {[r.generic, r.company, r.dar ? `${t.dar} ${r.dar}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <p className={card.rows.length ? note : "text-body"}>
            {card.rows.length ? t.registerNote : t.notInRegister}
          </p>
        </div>
      );
    case "recall":
      return (
        <div className={box}>
          {card.alerts.length ? (
            <ul className="flex flex-col gap-1.5">
              {card.alerts.map((a, i) => (
                <li
                  key={i}
                  className="flex flex-col rounded-xl border border-danger/30 bg-surface px-3 py-2"
                >
                  <span className="font-semibold text-ink">⚠️ {a.product}</span>
                  {a.reason ? (
                    <span className="text-body">{a.reason}</span>
                  ) : null}
                  <span className={note}>
                    {[a.source, a.issuedOn ? day(a.issuedOn, lang) : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <p className={card.alerts.length ? note : "text-body"}>
            {card.alerts.length ? t.alertNote : t.noAlerts}
          </p>
        </div>
      );
    case "papers":
      return (
        <div className={box}>
          {card.papers.length ? (
            <ul className="flex flex-col gap-1.5">
              {card.papers.map((p, i) => (
                <li
                  key={i}
                  className="flex flex-col rounded-xl bg-surface px-3 py-2"
                >
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-brand hover:underline"
                  >
                    {p.title} ↗
                  </a>
                  <span className={note}>
                    {[p.authors, p.year, p.venue].filter(Boolean).join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body">{t.noPapers}</p>
          )}
          <p className={note}>{t.papersNote}</p>
          <Link href="/patient/academy?tab=research" className={linkBtn}>
            {t.openAcademy} →
          </Link>
        </div>
      );
    case "open":
      return (
        <div className={box}>
          {card.feature === "body3d" && ui.inFrame ? (
            <button
              type="button"
              onClick={() => ui.setBodyOpen(true)}
              className={solidBtn + " self-start"}
            >
              <Icon name="skullSearch" className="h-4 w-4" />
              {t.open}: {t.features.body3d}
            </button>
          ) : (
            <Link
              href={FEATURE_HREF[card.feature]}
              className={solidBtn + " self-start"}
            >
              {t.open}: {t.features[card.feature] ?? card.feature} →
            </Link>
          )}
        </div>
      );
    case "help":
      return (
        <div className={box}>
          <p className="text-body">{t.helpText}</p>
          <Link href={FEATURE_HREF.financial_help} className={linkBtn}>
            {t.openHelp} →
          </Link>
        </div>
      );
    case "answer":
      return (
        <div className={box}>
          <span className="self-start rounded-full bg-soft px-2.5 py-0.5 text-xs font-bold text-brand">
            {t.levelLabel}: {t.level[card.level] ?? card.level}
          </span>
          {card.others.length ? (
            <div className="flex flex-col gap-1">
              <span className="font-semibold text-ink">{t.others}</span>
              <ul className="flex flex-col gap-1">
                {card.others.map((o, i) => (
                  <li
                    key={i}
                    className="rounded-xl bg-surface px-3 py-2 text-body"
                  >
                    {o.text}
                    {o.why ? (
                      <span className="block text-xs text-muted">{o.why}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {card.sources.length ? (
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold text-ink">{t.sources}</span>
              <ul className="flex flex-col gap-0.5">
                {card.sources.map((s, i) => (
                  <li key={i}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand hover:underline"
                    >
                      {s.kind === "paper" ? "📄" : "📖"} {s.title} ↗
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      );
  }
}

function ConfirmMedicine({
  card,
  t,
  live,
}: {
  card: Extract<Card, { kind: "confirm_medicine" }>;
  t: AssistantDict;
  live: boolean;
}) {
  const [state, setState] = useState<
    "idle" | "busy" | "ok" | "failed" | "limit" | "no"
  >("idle");
  async function add() {
    setState("busy");
    const r = await addMedicineFromChatAction(
      card.name,
      card.dose,
      card.times,
    ).catch(() => "failed" as const);
    setState(r === "ok" ? "ok" : r === "limit" ? "limit" : "failed");
  }
  return (
    <div className={box}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-surface px-3 py-2">
        <dt className="text-muted">{t.medName}</dt>
        <dd className="font-semibold text-ink">{card.name}</dd>
        <dt className="text-muted">{t.medDose}</dt>
        <dd className="text-ink">
          {card.dose || <span className="text-muted">{t.noDose}</span>}
        </dd>
        <dt className="text-muted">{t.medTimes}</dt>
        <dd className="text-ink">
          {card.times.length ? (
            card.times.join(", ")
          ) : (
            <span className="text-muted">{t.noTimes}</span>
          )}
        </dd>
      </dl>
      <p className={note}>🔒 {t.copyNote}</p>
      {state === "ok" ? (
        <p role="status" className="font-semibold text-ok">
          ✓ {t.added}{" "}
          <Link href={FEATURE_HREF.medicine} className="text-brand underline">
            {t.openMedicine}
          </Link>
        </p>
      ) : state === "failed" || state === "limit" ? (
        <p role="alert" className="font-semibold text-warn">
          {state === "limit" ? t.addLimit : t.addFailed}
        </p>
      ) : state === "no" ? (
        <p className="text-muted">{t.cancelled}</p>
      ) : live ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={add}
            disabled={state === "busy"}
            className={solidBtn}
          >
            {t.add}
          </button>
          <button
            type="button"
            onClick={() => setState("no")}
            className={linkBtn}
          >
            {t.cancel}
          </button>
        </div>
      ) : (
        <Link href={FEATURE_HREF.medicine} className={linkBtn}>
          {t.openMedicine} →
        </Link>
      )}
    </div>
  );
}

function ConfirmPharmacist({
  card,
  t,
  lang,
  live,
}: {
  card: Extract<Card, { kind: "confirm_pharmacist" }>;
  t: AssistantDict;
  lang: Lang;
  live: boolean;
}) {
  const [state, setState] = useState<"idle" | "busy" | "ok" | "failed" | "no">(
    "idle",
  );
  async function sendIt() {
    setState("busy");
    const r = await askPharmacistAction(card.question, null, lang).catch(
      () => ({ ok: false as const }),
    );
    setState(r.ok ? "ok" : "failed");
  }
  return (
    <div className={box}>
      <p className="rounded-xl bg-surface px-3 py-2 whitespace-pre-wrap text-ink">
        “{card.question}”
      </p>
      {state === "ok" ? (
        <p role="status" className="font-semibold text-ok">
          ✓ {t.sent}
        </p>
      ) : state === "failed" ? (
        <p role="alert" className="font-semibold text-warn">
          {t.sendFailed}
        </p>
      ) : state === "no" ? (
        <p className="text-muted">{t.cancelled}</p>
      ) : live ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={sendIt}
            disabled={state === "busy"}
            className={solidBtn}
          >
            {t.send}
          </button>
          <button
            type="button"
            onClick={() => setState("no")}
            className={linkBtn}
          >
            {t.cancel}
          </button>
        </div>
      ) : null}
    </div>
  );
}
