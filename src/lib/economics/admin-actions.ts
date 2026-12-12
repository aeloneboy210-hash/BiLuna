"use server";

import { revalidatePath } from "next/cache";
import { requireSignedIn } from "@/lib/auth/require-portal";
import {
  LEDGER_CATEGORIES,
  parseAmount,
  type LedgerCategory,
  type LedgerEntry,
} from "./logic";
import { addLedgerEntry, adminLedger, deleteLedgerEntry } from "./store";

/** The owner records money in or out. The database refuses anyone else, and the owner without two-step sign-in. */
export async function addLedgerAction(input: {
  day: string;
  direction: string;
  category: string;
  amount: string;
  note: string;
}): Promise<
  { ok: true; list: LedgerEntry[] } | { ok: false; error: "bad" | "failed" }
> {
  await requireSignedIn();
  const day = String(input?.day ?? "");
  const amount = parseAmount(String(input?.amount ?? ""));
  const direction =
    input?.direction === "in"
      ? "in"
      : input?.direction === "out"
        ? "out"
        : null;
  const category = (LEDGER_CATEGORIES as readonly string[]).includes(
    String(input?.category),
  )
    ? (input.category as LedgerCategory)
    : null;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    amount === null ||
    !direction ||
    !category
  )
    return { ok: false, error: "bad" };
  const ok = await addLedgerEntry({
    day,
    direction,
    category,
    amount,
    note: String(input?.note ?? "")
      .trim()
      .slice(0, 200),
  });
  if (!ok) return { ok: false, error: "failed" };
  revalidatePath("/admin/finances");
  return { ok: true, list: (await adminLedger()) ?? [] };
}

export async function deleteLedgerAction(
  id: number,
): Promise<LedgerEntry[] | null> {
  await requireSignedIn();
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!(await deleteLedgerEntry(id))) return null;
  revalidatePath("/admin/finances");
  return (await adminLedger()) ?? [];
}
