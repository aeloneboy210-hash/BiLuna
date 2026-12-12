import "server-only";
import { db } from "@/lib/health/chat-store";
import {
  listPurchases,
  searchPackPrices,
  searchPrices,
} from "@/lib/medicine/store";
import { searchStock } from "@/lib/pharmacy/store";
import {
  expenseError,
  type Expense,
  type ExpenseError,
  type ExpenseKind,
  type LedgerCategory,
  type LedgerEntry,
  type MedicineCost,
  type PriceLine,
  type UsageDay,
} from "./logic";

/** Every query runs as the signed-in person; the database decides what they may see and do. */

type ExpenseRow = {
  id: string;
  spent_on: string;
  kind: string;
  amount: number | string;
  note: string;
};

/** The person's own expenses from the last two years, newest first. */
export async function myExpenses(): Promise<Expense[]> {
  const { data, error } = await (
    await db()
  )
    .from("health_expenses")
    .select("id, spent_on, kind, amount, note")
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1500);
  if (error || !data) return [];
  return (data as ExpenseRow[]).map((r) => ({
    id: r.id,
    spentOn: r.spent_on,
    kind: r.kind as ExpenseKind,
    amount: Number(r.amount),
    note: r.note ?? "",
  }));
}

export async function addExpense(v: {
  day: string;
  kind: ExpenseKind;
  amount: number;
  note: string;
}): Promise<{ ok: true } | { ok: false; error: ExpenseError }> {
  const { error } = await (
    await db()
  ).rpc("add_health_expense", {
    p_day: v.day,
    p_kind: v.kind,
    p_amount: v.amount,
    p_note: v.note,
  });
  return error
    ? { ok: false, error: expenseError(error.message) }
    : { ok: true };
}

export async function deleteExpense(id: string): Promise<boolean> {
  const { error, count } = await (
    await db()
  )
    .from("health_expenses")
    .delete({ count: "exact" })
    .eq("id", id);
  return !error && (count ?? 0) > 0;
}

/** What the person paid for medicines, from their BiLuna Medicine purchase records. */
export async function medicineCosts(): Promise<MedicineCost[]> {
  return (await listPurchases()).map((p) => ({
    day: p.boughtOn,
    amount: p.price,
  }));
}

export async function myBudget(): Promise<number | null> {
  const { data } = await (
    await db()
  )
    .from("health_budget")
    .select("monthly")
    .maybeSingle();
  return data?.monthly ? Number(data.monthly) : null;
}

/** Saves the monthly budget, or removes it when null. */
export async function saveBudget(monthly: number | null): Promise<boolean> {
  const supabase = await db();
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return false;
  if (monthly === null) {
    const { error } = await supabase
      .from("health_budget")
      .delete()
      .eq("owner_id", me);
    return !error;
  }
  const { error } = await supabase
    .from("health_budget")
    .upsert(
      { owner_id: me, monthly, updated_at: new Date().toISOString() },
      { onConflict: "owner_id" },
    );
  return !error;
}

/**
 * One medicine's prices from three sources, each labelled and never mixed: BiLuna pharmacies' own prices (confirmed by
 * that pharmacy), printed pack prices (MRP) from BiLuna's reference list, and typical prices BiLuna users recorded.
 * null when every source failed.
 */
export async function medicinePrices(q: string): Promise<PriceLine[] | null> {
  const [stock, packs, reported] = await Promise.all([
    searchStock(q),
    searchPackPrices(q),
    searchPrices(q),
  ]);
  if (stock === null && packs === null && reported === null) return null;
  const lines: PriceLine[] = [];
  for (const s of stock ?? []) {
    if (s.price === null) continue;
    lines.push({
      kind: "confirmed",
      name: s.name,
      unit: s.unit,
      price: s.price,
      pharmacy: {
        name: s.pharmacy.name,
        area: s.pharmacy.area,
        phone: s.pharmacy.phone,
        inStock: s.inStock,
      },
      source: s.pharmacy.name,
      date: s.updatedAt,
    });
  }
  for (const p of packs ?? [])
    lines.push({
      kind: "printed",
      name: p.name,
      price: p.mrp,
      source: p.source,
      date: p.seenOn,
    });
  for (const r of reported ?? [])
    lines.push({
      kind: "reported",
      name: r.item,
      price: r.typical,
      low: r.low,
      high: r.high,
      people: r.people,
      source: "BiLuna users",
      date: null,
    });
  return lines;
}

// BiLuna finances: the database refuses anyone but the owner with two-step sign-in.

type LedgerRow = {
  id: number;
  day: string;
  direction: string;
  category: string;
  amount: number | string;
  note: string;
};

export async function adminLedger(): Promise<LedgerEntry[] | null> {
  const { data, error } = await (await db()).rpc("admin_ledger");
  if (error || !Array.isArray(data)) return null;
  return (data as LedgerRow[]).map((r) => ({
    id: Number(r.id),
    day: r.day,
    direction: r.direction === "in" ? "in" : "out",
    category: r.category as LedgerCategory,
    amount: Number(r.amount),
    note: r.note ?? "",
  }));
}

export async function addLedgerEntry(
  v: Omit<LedgerEntry, "id">,
): Promise<boolean> {
  const { error } = await (
    await db()
  ).rpc("add_ledger_entry", {
    p_day: v.day,
    p_direction: v.direction,
    p_category: v.category,
    p_amount: v.amount,
    p_note: v.note,
  });
  return !error;
}

export async function deleteLedgerEntry(id: number): Promise<boolean> {
  const { error } = await (await db()).rpc("delete_ledger_entry", { p_id: id });
  return !error;
}

export async function freeUsage(days = 14): Promise<UsageDay[]> {
  const { data, error } = await (
    await db()
  ).rpc("admin_free_usage", { p_days: days });
  if (error || !Array.isArray(data)) return [];
  return (data as { day: string; people: number; messages: number }[]).map(
    (r) => ({
      day: r.day,
      people: Number(r.people),
      messages: Number(r.messages),
    }),
  );
}
