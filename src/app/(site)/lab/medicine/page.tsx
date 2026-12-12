import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { getDict } from "@/lib/i18n/server";
import type { Purchase } from "@/lib/medicine/costs";
import {
  dayBefore,
  dhakaDay,
  type DoseLog,
  type Medicine,
} from "@/lib/medicine/logic";
import { officialPart } from "@/lib/dgda/part";
import { LabMedicineDemo } from "./LabMedicineDemo";

export const metadata: Metadata = {
  title: "Test medicine page",
  robots: { index: false },
};

/** Preview links only (404 on the live site): the Medicine page with made-up medicines, no sign-in, nothing saved. */
export default async function LabMedicinePage() {
  if (!labAllowed()) notFound();
  const { dict, lang } = await getDict();
  const today = dhakaDay();
  const base = {
    prescribedBy: "Sample Clinic, Dhaka",
    quantityAt: `${dayBefore(today, 3)}T02:00:00Z`,
    startedOn: dayBefore(today, 10),
    stoppedOn: null,
  };
  const medicines: Medicine[] = [
    {
      ...base,
      id: "00000000-0000-4000-8000-000000000001",
      name: "Napa",
      ingredient: "Paracetamol",
      strength: "500 mg",
      instructions: "1+0+1, after meal, 5 days",
      times: ["08:00", "21:00"],
      unitsPerDose: 1,
      quantity: 10,
    },
    {
      ...base,
      id: "00000000-0000-4000-8000-000000000002",
      name: "Ace Plus",
      ingredient: "Paracetamol + Caffeine",
      strength: "500/65 mg",
      instructions: "When needed for headache",
      times: ["14:00"],
      unitsPerDose: 1,
      quantity: null,
    },
    {
      ...base,
      id: "00000000-0000-4000-8000-000000000003",
      name: "Seclo",
      ingredient: "Omeprazole",
      strength: "20 mg",
      instructions: "1+0+0, 30 minutes before breakfast",
      times: ["07:30"],
      unitsPerDose: 1,
      quantity: 30,
    },
    {
      ...base,
      id: "00000000-0000-4000-8000-000000000005",
      name: "Omezole",
      ingredient: "Omeprazole",
      strength: "20 mg",
      instructions: "1+0+1, before meal",
      times: ["07:30", "19:30"],
      unitsPerDose: 1,
      quantity: 14,
    },
    {
      ...base,
      id: "00000000-0000-4000-8000-000000000004",
      name: "Moxacil",
      ingredient: "Amoxicillin",
      strength: "500 mg",
      instructions: "1+1+1, 7 days",
      times: ["08:00", "14:00", "22:00"],
      unitsPerDose: 1,
      quantity: 21,
      startedOn: dayBefore(today, 20),
      stoppedOn: dayBefore(today, 13),
    },
  ];
  const logs: DoseLog[] = [
    { medicineId: medicines[2].id, day: today, slot: "07:30", status: "taken" },
    { medicineId: medicines[0].id, day: today, slot: "08:00", status: "later" },
    {
      medicineId: medicines[0].id,
      day: dayBefore(today, 1),
      slot: "08:00",
      status: "taken",
    },
    {
      medicineId: medicines[0].id,
      day: dayBefore(today, 1),
      slot: "21:00",
      status: "missed",
    },
    {
      medicineId: medicines[2].id,
      day: dayBefore(today, 1),
      slot: "07:30",
      status: "taken",
    },
    {
      medicineId: medicines[0].id,
      day: dayBefore(today, 2),
      slot: "21:00",
      status: "skipped",
    },
  ];
  const purchases: Purchase[] = [
    {
      id: "p1",
      medicineId: medicines[0].id,
      item: "Napa 500 mg",
      boughtOn: dayBefore(today, 3),
      quantity: 10,
      price: 12,
      pharmacy: "Sample Pharmacy",
    },
    {
      id: "p2",
      medicineId: medicines[2].id,
      item: "Seclo 20 mg",
      boughtOn: dayBefore(today, 3),
      quantity: 30,
      price: 150,
      pharmacy: "Sample Pharmacy",
    },
    {
      id: "p3",
      medicineId: null,
      item: "Oral saline",
      boughtOn: dayBefore(today, 40),
      quantity: 10,
      price: 60,
      pharmacy: "",
    },
  ];
  const official = await officialPart(dict.official, medicines, today);
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
      <p className="rounded-xl bg-soft px-4 py-2 text-sm text-body">
        Demo without sign-in: every button works, but only in this browser tab.
        Nothing is saved, and reloading the page starts again. The made-up
        health profile lists allergies to dust and amoxicillin. The Ask BiLuna
        buttons open the test chat. Ask a pharmacist and Send a list to a
        pharmacy use a made-up pharmacist and made-up pharmacies: press “Check
        for replies” or “Check for answers” a few seconds after sending.
      </p>
      <LabMedicineDemo
        t={dict.medicine}
        official={official}
        pt={dict.pharmacy}
        danger={dict.health.danger}
        lang={lang}
        initialMedicines={medicines}
        initialLogs={logs}
        initialPurchases={purchases}
        allergies="dust, amoxicillin"
      />
    </main>
  );
}
