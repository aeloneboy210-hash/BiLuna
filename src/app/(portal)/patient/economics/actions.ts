"use server";

import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/auth/require-portal";
import {
  checkExpense,
  parseAmount,
  type Expense,
  type ExpenseError,
  type ExpenseInput,
  type PriceLine,
} from "@/lib/economics/logic";
import {
  addExpense,
  deleteExpense,
  medicinePrices,
  myExpenses,
  saveBudget,
} from "@/lib/economics/store";
import { dhakaToday } from "@/lib/navigator/logic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One medicine's prices from the three labelled sources; null if none answered. */
export async function medicinePricesAction(
  q: string,
): Promise<PriceLine[] | null> {
  await requirePortal("patient");
  const query = String(q ?? "").trim();
  if (query.length < 2 || query.length > 60) return [];
  return medicinePrices(query);
}

export async function addExpenseAction(
  input: ExpenseInput,
): Promise<{ ok: true; list: Expense[] } | { ok: false; error: ExpenseError }> {
  await requirePortal("patient");
  const checked = checkExpense(
    {
      day: String(input?.day ?? ""),
      kind: String(input?.kind ?? ""),
      amount: String(input?.amount ?? ""),
      note: String(input?.note ?? ""),
    },
    dhakaToday(),
  );
  if (!checked.ok) return checked;
  const res = await addExpense(checked.value);
  if (!res.ok) return res;
  revalidatePath("/patient/economics");
  return { ok: true, list: await myExpenses() };
}

export async function deleteExpenseAction(
  id: string,
): Promise<Expense[] | null> {
  await requirePortal("patient");
  if (!UUID.test(String(id))) return null;
  if (!(await deleteExpense(id))) return null;
  revalidatePath("/patient/economics");
  return myExpenses();
}

/** Saves the monthly budget; an empty box removes it. */
export async function saveBudgetAction(
  amount: string,
): Promise<{ ok: boolean; budget: number | null }> {
  await requirePortal("patient");
  const text = String(amount ?? "").trim();
  const value = text ? parseAmount(text) : null;
  if (text && value === null) return { ok: false, budget: null };
  const ok = await saveBudget(value);
  if (ok) revalidatePath("/patient/economics");
  return { ok, budget: value };
}
