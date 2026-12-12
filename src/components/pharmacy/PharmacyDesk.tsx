"use client";

import { useContext, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { taka } from "@/lib/medicine/costs";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import {
  isOpen,
  nextMoves,
  parseAnswerForm,
  requestTotal,
  type InboxRequest,
} from "@/lib/pharmacy/logic";
import { formatDhaka } from "@/lib/ui/dhaka-time";
import {
  fieldClass,
  PharmacyHandlersContext,
  primarySmall,
  secondarySmall,
} from "./handlers";

type T = Dictionary["pharmacy"]["desk"];

/** An approved pharmacy's inbox: answer each line, then mark ready and collected. Only a pickup code, never a name. */
export function PharmacyDesk({
  t,
  status,
  lang,
  initial,
}: {
  t: T;
  status: Dictionary["pharmacy"]["send"]["status"];
  lang: Lang;
  initial: InboxRequest[];
}) {
  const h = useContext(PharmacyHandlersContext);
  const [list, setList] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const open = list.filter((r) => isOpen(r.status));
  const done = list.filter((r) => !isOpen(r.status));

  const move = async (
    r: InboxRequest,
    to: "ready" | "collected" | "declined",
  ) => {
    if (to === "declined" && !window.confirm(t.declineConfirm)) return;
    setError(null);
    setBusy(r.id);
    const next = await h.move(r.id, to);
    setBusy(null);
    if (next) setList(next);
    else setError({ id: r.id, text: t.actionFailed });
  };

  const card = (r: InboxRequest) => {
    const moves = nextMoves(r.status);
    const total = requestTotal(r.items);
    return (
      <li
        key={r.id}
        className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-muted">{t.code}</span>
            <span className="font-mono text-2xl font-bold tracking-[0.2em] text-brand">
              {r.code}
            </span>
          </div>
          <span className="rounded-full bg-tint px-3 py-1 text-xs font-bold text-brand">
            {status[r.status]}
          </span>
        </div>
        <p className="text-xs text-muted">{formatDhaka(r.createdAt, lang)}</p>
        {r.note ? (
          <p className="rounded-xl bg-ground px-3 py-2 text-sm text-ink">
            <span className="font-semibold">{t.note}:</span> {r.note}
          </p>
        ) : null}
        {moves.includes("answer") ? (
          <form
            className="flex flex-col gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              const parsed = parseAnswerForm(
                new FormData(e.currentTarget),
                r.items,
              );
              if (!parsed.ok) {
                setError({ id: r.id, text: t.answerErrors[parsed.error] });
                return;
              }
              setBusy(r.id);
              const result = await h.answer(r.id, parsed.answers);
              setBusy(null);
              if (result.ok) setList(result.list);
              else setError({ id: r.id, text: t.answerErrors[result.error] });
            }}
          >
            <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
              {r.items.map((i) => (
                <li
                  key={i.id}
                  className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="min-w-0 break-words text-sm text-ink">
                    {i.name} <span className="text-muted">· {i.amount}</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-sm">
                      <input
                        type="radio"
                        name={`answer-${i.id}`}
                        value="have"
                        defaultChecked={i.answer === "have"}
                        className="h-5 w-5 accent-[var(--color-brand)]"
                      />
                      <span>{t.have}</span>
                    </label>
                    <label className="flex items-center gap-1.5 text-sm">
                      <input
                        type="radio"
                        name={`answer-${i.id}`}
                        value="no"
                        defaultChecked={i.answer === "no"}
                        className="h-5 w-5 accent-[var(--color-brand)]"
                      />
                      <span>{t.no}</span>
                    </label>
                    <input
                      name={`price-${i.id}`}
                      inputMode="decimal"
                      defaultValue={i.price ?? ""}
                      placeholder={t.price}
                      aria-label={`${t.price}: ${i.name}`}
                      className={`${fieldClass} w-40`}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <button
              type="submit"
              disabled={busy === r.id}
              className={`${primarySmall} self-start`}
            >
              <Icon name="send" className="h-4 w-4" />
              {busy === r.id ? t.answering : t.answer}
            </button>
          </form>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
            {r.items.map((i) => (
              <li
                key={i.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <span className="min-w-0 break-words text-ink">
                  {i.name} <span className="text-muted">· {i.amount}</span>
                </span>
                <span
                  className={`text-xs font-bold ${i.answer === "have" ? "text-brand" : "text-danger"}`}
                >
                  {i.answer === "have"
                    ? `${t.have}${i.price !== null ? ` · ${taka(i.price, lang)}` : ""}`
                    : t.no}
                </span>
              </li>
            ))}
          </ul>
        )}
        {total !== null ? (
          <p className="text-sm font-semibold text-ink">
            {t.total.replace("{total}", taka(total, lang))}
          </p>
        ) : null}
        {moves.some((m) => m !== "answer") ? (
          <div className="flex flex-wrap gap-2">
            {moves.includes("ready") ? (
              <button
                type="button"
                disabled={busy === r.id}
                onClick={() => move(r, "ready")}
                className={primarySmall}
              >
                {t.ready}
              </button>
            ) : null}
            {moves.includes("collected") ? (
              <button
                type="button"
                disabled={busy === r.id}
                onClick={() => move(r, "collected")}
                className={primarySmall}
              >
                {t.collected}
              </button>
            ) : null}
            {moves.includes("declined") ? (
              <button
                type="button"
                disabled={busy === r.id}
                onClick={() => move(r, "declined")}
                className={secondarySmall}
              >
                {t.decline}
              </button>
            ) : null}
          </div>
        ) : null}
        {error?.id === r.id ? (
          <p className="text-sm font-semibold text-danger">{error.text}</p>
        ) : null}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <button
          type="button"
          disabled={refreshing}
          onClick={async () => {
            setRefreshing(true);
            try {
              setList(await h.refreshInbox());
            } catch {
              setError({ id: "", text: t.actionFailed });
            }
            setRefreshing(false);
          }}
          className={secondarySmall}
        >
          {refreshing ? t.refreshing : t.refresh}
        </button>
      </div>
      {error?.id === "" ? (
        <p className="text-sm font-semibold text-danger">{error.text}</p>
      ) : null}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">
          {t.open}{" "}
          <span className="text-muted">
            ({open.length.toLocaleString(lang === "bn" ? "bn-BD" : "en-US")})
          </span>
        </h2>
        {open.length ? (
          <ul className="flex flex-col gap-4">{open.map(card)}</ul>
        ) : (
          <p className="text-sm text-muted">{t.none}</p>
        )}
      </section>
      {done.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">
            {t.done}{" "}
            <span className="text-muted">
              ({done.length.toLocaleString(lang === "bn" ? "bn-BD" : "en-US")})
            </span>
          </h2>
          <ul className="flex flex-col gap-4">{done.map(card)}</ul>
        </section>
      ) : null}
    </div>
  );
}
