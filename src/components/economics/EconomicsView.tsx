"use client";

import { useState } from "react";
import {
  addExpenseAction,
  deleteExpenseAction,
  medicinePricesAction,
  saveBudgetAction,
} from "@/app/(portal)/patient/economics/actions";
import type { EconomicsDict } from "@/lib/i18n/economics-dict";
import type { Lang } from "@/lib/i18n/lang";
import {
  ECON_TABS,
  type EconTab,
  type Expense,
  type MedicineCost,
} from "@/lib/economics/logic";
import { Assistance } from "./Assistance";
import { Expenses } from "./Expenses";
import { Prices } from "./Prices";

/** BiLuna Economics: prices with their sources, the person's own health expenses, and financial help. */
export function EconomicsView({
  t,
  lang,
  tab: firstTab,
  expenses,
  medicines,
  budget,
}: {
  t: EconomicsDict;
  lang: Lang;
  tab: EconTab;
  expenses: Expense[];
  medicines: MedicineCost[];
  budget: number | null;
}) {
  const [tab, setTab] = useState<EconTab>(firstTab);
  const choose = (next: EconTab) => {
    setTab(next);
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("tab", next);
      window.history.replaceState(null, "", u);
    } catch {}
  };
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <p className="max-w-3xl text-body">{t.intro}</p>
      </div>
      <div
        role="tablist"
        aria-label={t.title}
        className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap"
      >
        {ECON_TABS.map((id) => (
          <button
            key={id}
            id={`tab-${id}`}
            role="tab"
            type="button"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => choose(id)}
            className={`inline-flex min-h-11 items-center justify-center rounded-full border px-4 text-sm font-semibold ${
              tab === id
                ? "border-brand bg-brand text-on-brand"
                : "border-line bg-surface text-body hover:border-brand hover:text-brand"
            }`}
          >
            {t.tabs[id]}
          </button>
        ))}
      </div>
      <div
        id="panel-prices"
        role="tabpanel"
        aria-labelledby="tab-prices"
        hidden={tab !== "prices"}
      >
        <Prices t={t} lang={lang} search={medicinePricesAction} />
      </div>
      <div
        id="panel-expenses"
        role="tabpanel"
        aria-labelledby="tab-expenses"
        hidden={tab !== "expenses"}
      >
        <Expenses
          t={t}
          lang={lang}
          expenses={expenses}
          medicines={medicines}
          budget={budget}
          handlers={{
            add: addExpenseAction,
            remove: deleteExpenseAction,
            saveBudget: saveBudgetAction,
          }}
        />
      </div>
      <div
        id="panel-help"
        role="tabpanel"
        aria-labelledby="tab-help"
        hidden={tab !== "help"}
      >
        <Assistance t={t} lang={lang} />
      </div>
      <p className="text-xs text-muted">{t.later}</p>
    </div>
  );
}
