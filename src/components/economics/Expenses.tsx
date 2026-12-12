"use client";

import { useMemo, useState } from "react";
import type { EconomicsDict } from "@/lib/i18n/economics-dict";
import type { Lang } from "@/lib/i18n/lang";
import {
  budgetState,
  checkExpense,
  EXPENSE_KINDS,
  monthlyTotals,
  monthOf,
  taka,
  type Expense,
  type ExpenseError,
  type ExpenseInput,
  type MedicineCost,
  type TotalKind,
} from "@/lib/economics/logic";
import { dhakaToday } from "@/lib/navigator/logic";
import { formatDay } from "@/lib/ui/dhaka-time";

export type ExpenseHandlers = {
  add: (
    input: ExpenseInput,
  ) => Promise<
    { ok: true; list: Expense[] } | { ok: false; error: ExpenseError }
  >;
  remove: (id: string) => Promise<Expense[] | null>;
  saveBudget: (
    amount: string,
  ) => Promise<{ ok: boolean; budget: number | null }>;
};

const input =
  "min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted";
const KIND_ORDER: TotalKind[] = [
  "doctor",
  "test",
  "hospital",
  "medicine",
  "transport",
  "other",
];

const monthName = (month: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(`${month}-15T12:00:00+06:00`));

/** The person's own health expenses: monthly totals (with medicines from purchase records), a budget, and a list. */
export function Expenses({
  t,
  lang,
  expenses: first,
  medicines,
  budget: firstBudget,
  handlers,
}: {
  t: EconomicsDict;
  lang: Lang;
  expenses: Expense[];
  medicines: MedicineCost[];
  budget: number | null;
  handlers: ExpenseHandlers;
}) {
  const x = t.expenses;
  const today = dhakaToday();
  const [list, setList] = useState(first);
  const [budget, setBudget] = useState(firstBudget);
  const [day, setDay] = useState(today);
  const [kind, setKind] = useState<string>("doctor");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<ExpenseError | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [budgetText, setBudgetText] = useState(
    firstBudget ? String(firstBudget) : "",
  );
  const [budgetMsg, setBudgetMsg] = useState<"saved" | "failed" | null>(null);

  const months = useMemo(
    () => monthlyTotals(list, medicines),
    [list, medicines],
  );
  const thisMonth = months.find((m) => m.month === monthOf(today));
  const state = budgetState(budget, thisMonth?.total ?? 0);
  const fill = (s: string, vars: Record<string, string>) =>
    Object.entries(vars).reduce((acc, [k, v]) => acc.replace(`{${k}}`, v), s);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const value = { day, kind, amount, note };
    const checked = checkExpense(value, today);
    if (!checked.ok) return setError(checked.error);
    setBusy(true);
    setError(null);
    try {
      const res = await handlers.add(value);
      if (res.ok) {
        setList(res.list);
        setAmount("");
        setNote("");
      } else setError(res.error);
    } catch {
      setError("failed");
    }
    setBusy(false);
  }

  async function remove(id: string) {
    if (!window.confirm(x.deleteConfirm)) return;
    setDeleteFailed(false);
    const next = await handlers.remove(id).catch(() => null);
    if (next) setList(next);
    else setDeleteFailed(true);
  }

  async function saveBudget(e: React.FormEvent) {
    e.preventDefault();
    const res = await handlers
      .saveBudget(budgetText)
      .catch(() => ({ ok: false, budget: null }));
    if (res.ok) setBudget(res.budget);
    setBudgetMsg(res.ok ? "saved" : "failed");
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-body">🔒 {x.intro}</p>

      <section
        aria-labelledby="this-month"
        className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="this-month" className="text-lg font-semibold text-ink">
            {x.thisMonth} · {monthName(monthOf(today), lang)}
          </h2>
          <span className="font-display text-2xl font-bold text-ink">
            {taka(thisMonth?.total ?? 0, lang)}
          </span>
        </div>
        {state ? (
          <div className="flex flex-col gap-1">
            <div
              className="h-3 w-full overflow-hidden rounded-full bg-soft"
              role="progressbar"
              aria-valuenow={Math.min(state.percent, 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`h-full rounded-full ${state.over ? "bg-danger" : "bg-brand"}`}
                style={{ width: `${Math.min(state.percent, 100)}%` }}
              />
            </div>
            <span className="text-sm text-body">
              {fill(x.budget.spent, {
                spent: taka(state.spent, lang),
                budget: taka(state.budget, lang),
              })}
            </span>
            <span
              className={`text-sm font-semibold ${state.over ? "text-danger" : "text-ink"}`}
            >
              {state.over
                ? fill(x.budget.over, { over: taka(-state.left, lang) })
                : fill(x.budget.left, { left: taka(state.left, lang) })}
            </span>
          </div>
        ) : (
          <span className="text-sm text-muted">{x.budget.none}</span>
        )}
        <form
          onSubmit={saveBudget}
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
        >
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-semibold text-ink">
            {x.budget.label}
            <input
              value={budgetText}
              onChange={(e) => setBudgetText(e.target.value)}
              inputMode="decimal"
              maxLength={14}
              className={`${input} font-normal`}
            />
          </label>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-brand bg-surface px-5 text-sm font-semibold text-brand hover:bg-soft"
          >
            {x.budget.save}
          </button>
        </form>
        <span className="text-xs text-muted">{x.budget.clearHint}</span>
        {budgetMsg ? (
          <span
            role={budgetMsg === "saved" ? "status" : "alert"}
            className={`text-sm font-semibold ${budgetMsg === "saved" ? "text-ok" : "text-warn"}`}
          >
            {budgetMsg === "saved" ? `✓ ${x.budget.saved}` : x.budget.failed}
          </span>
        ) : null}
      </section>

      <section aria-labelledby="add-expense" className="flex flex-col gap-3">
        <h2 id="add-expense" className="text-lg font-semibold text-ink">
          {x.addTitle}
        </h2>
        <form
          onSubmit={add}
          className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
              {x.day}
              <input
                type="date"
                value={day}
                max={today}
                onChange={(e) => setDay(e.target.value)}
                className={`${input} font-normal`}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
              {x.kind}
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value)}
                className={`${input} font-normal`}
              >
                {EXPENSE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {x.kinds[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
              {x.amount}
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                maxLength={14}
                required
                className={`${input} font-normal`}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
            {x.note}
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={120}
              placeholder={x.notePlaceholder}
              className={`${input} font-normal`}
            />
          </label>
          <p className="text-xs text-muted">💊 {x.medicineNote}</p>
          {error ? (
            <p role="alert" className="text-sm font-semibold text-warn">
              {x.errors[error]}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 items-center self-start rounded-full bg-brand px-5 text-sm font-semibold text-on-brand hover:bg-aqua disabled:opacity-60"
          >
            {busy ? x.adding : x.add}
          </button>
        </form>
      </section>

      <section aria-labelledby="months" className="flex flex-col gap-2">
        <h2 id="months" className="text-lg font-semibold text-ink">
          {x.months}
        </h2>
        {months.length ? (
          <ul className="flex flex-col gap-2">
            {months.slice(0, 12).map((m) => (
              <li
                key={m.month}
                className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-3 text-sm"
              >
                <span className="flex flex-wrap items-baseline justify-between gap-2">
                  <b className="text-ink">{monthName(m.month, lang)}</b>
                  <b className="text-ink">{taka(m.total, lang)}</b>
                </span>
                <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-body">
                  {KIND_ORDER.filter((k) => m.byKind[k] > 0).map((k) => (
                    <span key={k}>
                      {x.kinds[k]}: {taka(m.byKind[k], lang)}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-body">{x.none}</p>
        )}
      </section>

      {list.length ? (
        <section aria-labelledby="recent" className="flex flex-col gap-2">
          <h2 id="recent" className="text-lg font-semibold text-ink">
            {x.recent}
          </h2>
          {deleteFailed ? (
            <p role="alert" className="text-sm font-semibold text-warn">
              {x.deleteFailed}
            </p>
          ) : null}
          <ul className="flex flex-col gap-1.5">
            {list.slice(0, 30).map((e) => (
              <li
                key={e.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm"
              >
                <span className="min-w-0">
                  <b className="text-ink">{x.kinds[e.kind]}</b> ·{" "}
                  {formatDay(`${e.spentOn}T12:00:00+06:00`, lang)}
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
                    {x.delete}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="text-xs text-muted">{x.notAdvice}</p>
    </div>
  );
}
