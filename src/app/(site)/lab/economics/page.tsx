import { notFound } from "next/navigation";
import { EconomicsView } from "@/components/economics/EconomicsView";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { getDict } from "@/lib/i18n/server";
import { dhakaToday } from "@/lib/navigator/logic";

/** Preview links only (404 on the live site): Economics with made-up expenses, to look at the screens. */
export default async function LabEconomicsPage() {
  if (!labAllowed()) notFound();
  const { dict, lang } = await getDict();
  const today = dhakaToday();
  return (
    <EconomicsView
      t={dict.economics}
      lang={lang}
      tab="expenses"
      expenses={[
        {
          id: "00000000-0000-4000-8000-000000000001",
          spentOn: today,
          kind: "test",
          amount: 450,
          note: "Sample: blood test",
        },
        {
          id: "00000000-0000-4000-8000-000000000002",
          spentOn: today,
          kind: "doctor",
          amount: 700,
          note: "Sample: doctor visit",
        },
      ]}
      medicines={[{ day: today, amount: 120 }]}
      budget={2000}
    />
  );
}
