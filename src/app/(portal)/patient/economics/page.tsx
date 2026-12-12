import type { Metadata } from "next";
import { EconomicsView } from "@/components/economics/EconomicsView";
import { requirePortal } from "@/lib/auth/require-portal";
import { parseEconTab } from "@/lib/economics/logic";
import { medicineCosts, myBudget, myExpenses } from "@/lib/economics/store";
import { getDict } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "BiLuna Economics" };

/** BiLuna Economics: labelled prices, the person's own health expenses and budget, and financial help programs. */
export default async function EconomicsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requirePortal("patient");
  const { dict, lang } = await getDict();
  const [expenses, medicines, budget, sp] = await Promise.all([
    myExpenses(),
    medicineCosts(),
    myBudget(),
    searchParams,
  ]);
  return (
    <EconomicsView
      t={dict.economics}
      lang={lang}
      tab={parseEconTab(sp.tab)}
      expenses={expenses}
      medicines={medicines}
      budget={budget}
    />
  );
}
