/**
 * BiLuna Economics rules shared by the page and the server: health expenses, monthly totals and the budget, the
 * labelled price list, and BiLuna's own finances. The database checks expenses and ledger entries again.
 */

export const ECON_TABS = ["prices", "expenses", "help"] as const;
export type EconTab = (typeof ECON_TABS)[number];
export const parseEconTab = (v: unknown): EconTab =>
  (ECON_TABS as readonly string[]).includes(String(v))
    ? (v as EconTab)
    : "prices";

/** Expense kinds typed here. Medicines are not one of them: they come from BiLuna Medicine's purchase records. */
export const EXPENSE_KINDS = [
  "doctor",
  "test",
  "hospital",
  "transport",
  "other",
] as const;
export type ExpenseKind = (typeof EXPENSE_KINDS)[number];
/** What a month's total is made of: the typed kinds plus medicines from purchase records. */
export type TotalKind = ExpenseKind | "medicine";

export type Expense = {
  id: string;
  spentOn: string;
  kind: ExpenseKind;
  amount: number;
  note: string;
};
export type ExpenseError =
  "badDay" | "badKind" | "badAmount" | "limit" | "tooMany" | "failed";

/** YYYY-MM of a YYYY-MM-DD day. */
export const monthOf = (day: string) => day.slice(0, 7);

/** Reads a typed amount: Bangla or English digits, commas allowed, up to 2 decimals; null if not a positive amount. */
export function parseAmount(v: unknown): number | null {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const s = String(v)
    .replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))
    .replace(/[,\s৳]|tk|taka|টাকা/gi, "");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= 10_000_000 ? n : null;
}

export type ExpenseInput = {
  day: string;
  kind: string;
  amount: string | number;
  note: string;
};

/** Checks a new expense: a day up to today (and not over 10 years back), a known kind and a positive amount. */
export function checkExpense(
  input: ExpenseInput,
  today: string,
):
  | {
      ok: true;
      value: { day: string; kind: ExpenseKind; amount: number; note: string };
    }
  | { ok: false; error: ExpenseError } {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.day) ||
    input.day > today ||
    input.day < `${Number(today.slice(0, 4)) - 10}${today.slice(4)}`
  )
    return { ok: false, error: "badDay" };
  if (!(EXPENSE_KINDS as readonly string[]).includes(input.kind))
    return { ok: false, error: "badKind" };
  const amount = parseAmount(input.amount);
  if (amount === null) return { ok: false, error: "badAmount" };
  return {
    ok: true,
    value: {
      day: input.day,
      kind: input.kind as ExpenseKind,
      amount,
      note: input.note.replace(/\s+/g, " ").trim().slice(0, 120),
    },
  };
}

export function expenseError(code: string | undefined): ExpenseError {
  const map: Record<string, ExpenseError> = {
    bad_day: "badDay",
    bad_kind: "badKind",
    bad_amount: "badAmount",
    limit: "limit",
    too_many: "tooMany",
  };
  return (code && map[code]) || "failed";
}

export type MedicineCost = { day: string; amount: number };
export type MonthTotal = {
  month: string;
  total: number;
  byKind: Record<TotalKind, number>;
};

const emptyKinds = (): Record<TotalKind, number> => ({
  doctor: 0,
  test: 0,
  hospital: 0,
  transport: 0,
  other: 0,
  medicine: 0,
});
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Monthly totals, newest month first, from typed expenses and medicine purchases. */
export function monthlyTotals(
  expenses: readonly Pick<Expense, "spentOn" | "kind" | "amount">[],
  medicines: readonly MedicineCost[],
): MonthTotal[] {
  const months = new Map<string, MonthTotal>();
  const add = (day: string, kind: TotalKind, amount: number) => {
    const m = monthOf(day);
    const row = months.get(m) ?? { month: m, total: 0, byKind: emptyKinds() };
    row.byKind[kind] = round2(row.byKind[kind] + amount);
    row.total = round2(row.total + amount);
    months.set(m, row);
  };
  for (const e of expenses) add(e.spentOn, e.kind, e.amount);
  for (const m of medicines) add(m.day, "medicine", m.amount);
  return [...months.values()].sort((a, b) => b.month.localeCompare(a.month));
}

export type BudgetState = {
  budget: number;
  spent: number;
  left: number;
  percent: number;
  over: boolean;
};

/** How this month compares with the person's monthly budget. */
export function budgetState(
  budget: number | null,
  spent: number,
): BudgetState | null {
  if (!budget || budget <= 0) return null;
  return {
    budget,
    spent,
    left: round2(budget - spent),
    percent: Math.min(999, Math.round((spent / budget) * 100)),
    over: spent > budget,
  };
}

/** Taka with the person's digits: "৳ 1,250" / "৳ ১,২৫০". */
export function taka(n: number, lang: "en" | "bn"): string {
  return `৳ ${n.toLocaleString(lang === "bn" ? "bn-BD" : "en-IN", { maximumFractionDigits: 2 })}`;
}

/** One medicine price, labelled by where it came from. Never mixed into one number. */
export type PriceKind = "confirmed" | "printed" | "reported";
export type PriceLine = {
  kind: PriceKind;
  name: string;
  /** For a pharmacy's own price: which pharmacy, where, and whether it has it now. */
  pharmacy?: {
    name: string;
    area: string;
    phone: string | null;
    inStock: boolean;
  };
  unit?: string | null;
  /** The price, or the typical price for patient reports. */
  price: number | null;
  low?: number;
  high?: number;
  people?: number;
  source: string;
  /** When the price was set or seen (YYYY-MM-DD or an ISO time); null for patient reports (last 12 months). */
  date: string | null;
};

/** BiLuna's own money record. */
export const LEDGER_CATEGORIES = [
  "donation",
  "grant",
  "prize",
  "service",
  "hosting",
  "ai",
  "domain",
  "other",
] as const;
export type LedgerCategory = (typeof LEDGER_CATEGORIES)[number];
export type LedgerEntry = {
  id: number;
  day: string;
  direction: "in" | "out";
  category: LedgerCategory;
  amount: number;
  note: string;
};
export type UsageDay = { day: string; people: number; messages: number };

export type LedgerMonth = {
  month: string;
  moneyIn: number;
  moneyOut: number;
  balance: number;
};

/** Money in and out per month, newest first, with the running balance up to that month. */
export function ledgerMonths(
  entries: readonly Pick<LedgerEntry, "day" | "direction" | "amount">[],
): LedgerMonth[] {
  const months = new Map<string, { moneyIn: number; moneyOut: number }>();
  for (const e of entries) {
    const m = months.get(monthOf(e.day)) ?? { moneyIn: 0, moneyOut: 0 };
    if (e.direction === "in") m.moneyIn = round2(m.moneyIn + e.amount);
    else m.moneyOut = round2(m.moneyOut + e.amount);
    months.set(monthOf(e.day), m);
  }
  let running = 0;
  const asc = [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => {
      running = round2(running + v.moneyIn - v.moneyOut);
      return { month, ...v, balance: running };
    });
  return asc.reverse();
}

/** The daily free AI allowance per person (see spendAiQuota). */
export const DAILY_AI_LIMIT = 150;
