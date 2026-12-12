"use client";

import { useState } from "react";
import type { EconomicsDict } from "@/lib/i18n/economics-dict";
import type { Lang } from "@/lib/i18n/lang";
import {
  addLedgerAction,
  deleteLedgerAction,
} from "@/lib/economics/admin-actions";
import {
  DAILY_AI_LIMIT,
  LEDGER_CATEGORIES,
  ledgerMonths,
  taka,
  type LedgerEntry,
  type UsageDay,
} from "@/lib/economics/logic";
import { dhakaToday } from "@/lib/navigator/logic";
import { formatDay } from "@/lib/ui/dhaka-time";

const input =
  "min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted";
const n = (x: number, lang: Lang) =>
  x.toLocaleString(lang === "bn" ? "bn-BD" : "en-US");
const monthName = (month: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(`${month}-15T12:00:00+06:00`));

/** The owner's BiLuna finances: money in and out, a monthly report, free AI use, and what keeps BiLuna free. */
export function Finances({
  t,
  lang,
  ledger: first,
  usage,
}: {
  t: EconomicsDict;
  lang: Lang;
  ledger: LedgerEntry[];
  usage: UsageDay[];
}) {
  const f = t.finances;
  const [list, setList] = useState(first);
  const [day, setDay] = useState(dhakaToday());
  const [direction, setDirection] = useState<"in" | "out">("out");
  const [category, setCategory] = useState<string>("hosting");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<"bad" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const months = ledgerMonths(list);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await addLedgerAction({
      day,
      direction,
      category,
      amount,
      note,
    }).catch(() => ({ ok: false as const, error: "failed" as const }));
    if (res.ok) {
      setList(res.list);
      setAmount("");
      setNote("");
    } else setMsg(res.error);
    setBusy(false);
  }

  async function remove(id: number) {
    if (!window.confirm(f.ledger.deleteConfirm)) return;
    const next = await deleteLedgerAction(id).catch(() => null);
    if (next) setList(next);
    else setMsg("failed");
  }

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="ledger-title" className="flex flex-col gap-3">
        <h2 id="ledger-title" className="text-2xl font-bold">
          {f.ledger.title}
        </h2>
        <form
          onSubmit={add}
          className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
              {f.ledger.day}
              <input
                type="date"
                value={day}
                onChange={(e) => setDay(e.target.value)}
                className={`${input} font-normal`}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
              {f.ledger.direction}
              <select
                value={direction}
                onChange={(e) =>
                  setDirection(e.target.value === "in" ? "in" : "out")
                }
                className={`${input} font-normal`}
              >
                <option value="in">{f.ledger.in}</option>
                <option value="out">{f.ledger.out}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
              {f.ledger.category}
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`${input} font-normal`}
              >
                {LEDGER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {f.ledger.categories[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
              {f.ledger.amount}
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                maxLength={16}
                className={`${input} font-normal`}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
            {f.ledger.note}
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
              className={`${input} font-normal`}
            />
          </label>
          {msg ? (
            <p role="alert" className="text-sm font-semibold text-warn">
              {f.ledger[msg]}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 items-center self-start rounded-full bg-brand px-5 text-sm font-semibold text-on-brand hover:bg-aqua disabled:opacity-60"
          >
            {busy ? f.ledger.saving : f.ledger.save}
          </button>
        </form>
        {list.length ? (
          <ul className="flex flex-col gap-1.5">
            {list.map((e) => (
              <li
                key={e.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm"
              >
                <span className="min-w-0">
                  <b className={e.direction === "in" ? "text-ok" : "text-ink"}>
                    {e.direction === "in" ? f.ledger.in : f.ledger.out}
                  </b>{" "}
                  · {f.ledger.categories[e.category]} ·{" "}
                  {formatDay(`${e.day}T12:00:00+06:00`, lang)}
                  {e.note ? (
                    <span className="block truncate text-xs text-muted">
                      {e.note}
                    </span>
                  ) : null}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <b className="text-ink">{taka(e.amount, lang)}</b>
                  <button
                    type="button"
                    onClick={() => remove(e.id)}
                    className="min-h-11 rounded-full px-2 text-xs font-semibold text-danger hover:bg-danger/10"
                  >
                    {f.ledger.delete}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-body">{f.ledger.none}</p>
        )}
      </section>

      {months.length ? (
        <section aria-labelledby="months-title" className="flex flex-col gap-3">
          <h2 id="months-title" className="text-2xl font-bold">
            {f.months.title}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="p-2">{f.months.month}</th>
                  <th className="p-2">{f.months.in}</th>
                  <th className="p-2">{f.months.out}</th>
                  <th className="p-2">{f.months.balance}</th>
                </tr>
              </thead>
              <tbody>
                {months.map((m) => (
                  <tr key={m.month} className="border-b border-line">
                    <td className="p-2 font-semibold">
                      {monthName(m.month, lang)}
                    </td>
                    <td className="p-2">{taka(m.moneyIn, lang)}</td>
                    <td className="p-2">{taka(m.moneyOut, lang)}</td>
                    <td
                      className={`p-2 font-semibold ${m.balance < 0 ? "text-danger" : "text-ink"}`}
                    >
                      {taka(m.balance, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="usage-title" className="flex flex-col gap-3">
        <h2 id="usage-title" className="text-2xl font-bold">
          {f.usage.title}
        </h2>
        <p className="text-sm text-body">{f.usage.intro}</p>
        <p className="text-sm font-semibold text-ink">
          {f.usage.allowance.replace("{n}", n(DAILY_AI_LIMIT, lang))}
        </p>
        {usage.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[320px] text-left text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="p-2">{f.usage.day}</th>
                  <th className="p-2">{f.usage.people}</th>
                  <th className="p-2">{f.usage.messages}</th>
                </tr>
              </thead>
              <tbody>
                {usage.map((u) => (
                  <tr key={u.day} className="border-b border-line">
                    <td className="p-2">
                      {formatDay(`${u.day}T12:00:00+06:00`, lang)}
                    </td>
                    <td className="p-2">{n(u.people, lang)}</td>
                    <td className="p-2">{n(u.messages, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-body">{f.usage.none}</p>
        )}
      </section>

      <section
        aria-labelledby="plans-title"
        className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4"
      >
        <h2 id="plans-title" className="text-lg font-bold">
          {f.plans.title}
        </h2>
        <ul className="list-disc pl-5 text-sm text-body">
          {f.plans.items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
        <p className="text-sm font-semibold text-ink">{f.plans.rule}</p>
      </section>
    </div>
  );
}
