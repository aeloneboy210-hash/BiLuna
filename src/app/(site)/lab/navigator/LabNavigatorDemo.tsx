"use client";

import { useState } from "react";
import { Doctors } from "@/components/navigator/Doctors";
import { FindCare, type CareResult } from "@/components/navigator/FindCare";
import { MyCare } from "@/components/navigator/MyCare";
import { SosBar } from "@/components/navigator/NavigatorView";
import type { DoctorCard } from "@/lib/consult/doctors";
import type { NavigatorDict } from "@/lib/i18n/navigator-dict";
import type { Lang } from "@/lib/i18n/lang";
import {
  addDays,
  dhakaToday,
  type Appointment,
  type SavedPlace,
} from "@/lib/navigator/logic";
import type { CareSearch } from "@/lib/navigator/places";

const SAMPLE_DOCTORS: DoctorCard[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Dr. Sample Ahmed",
    specialty: "medicine",
    workplace: "Sample Hospital, Dhaka",
    languages: ["bn", "en"],
    bio: "Sample doctor for this test page.",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Dr. Sample Rahman",
    specialty: "paediatrics",
    workplace: "Sample Clinic, Chattogram",
    languages: ["bn"],
    bio: null,
  },
];

async function ask(body: Record<string, unknown>): Promise<CareResult> {
  const res = await fetch("/lab/navigator/find", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as {
    result?: CareResult;
    trace?: string[];
  } | null;
  console.log("[navigator lab]", json?.trace);
  return json?.result ?? null;
}

/** Navigator's screens on a preview link, with made-up doctors and requests; the map search is real. */
export function LabNavigatorDemo({
  t,
  lang,
  specialtyNames,
}: {
  t: NavigatorDict;
  lang: Lang;
  specialtyNames: Record<string, string>;
}) {
  const today = dhakaToday();
  const [appointments, setAppointments] = useState<Appointment[]>(() => [
    {
      id: "a1",
      doctorId: SAMPLE_DOCTORS[0].id,
      doctorName: SAMPLE_DOCTORS[0].name,
      specialty: "medicine",
      workplace: "Sample Hospital, Dhaka",
      reason: "Headache for a week (sample)",
      preferredDay: addDays(today, 2),
      preferredPart: "morning",
      mode: "in_person",
      status: "confirmed",
      confirmedFor: new Date(Date.now() + 2 * 86400_000).toISOString(),
      doctorNote: "Please bring old reports. (sample)",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]);
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const handlers = {
    near: (lat: number, lon: number, search: CareSearch, l: Lang) =>
      ask({ lat, lon, search, lang: l }),
    inArea: (area: string, search: CareSearch, l: Lang) =>
      ask({ area, search, lang: l }),
    save: async () => "sample-id",
  };
  return (
    <div className="flex flex-col gap-6">
      <p className="rounded-xl bg-warn/10 p-3 text-sm font-semibold text-warn">
        Preview test page: sample doctors and requests; the map search is real.
      </p>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      <SosBar t={t} />
      <h2 className="text-xl font-semibold">{t.tabs.find}</h2>
      <FindCare
        t={t}
        lang={lang}
        mode="find"
        handlers={handlers}
        defaultArea="Mirpur, Dhaka"
        defaultWheelchair={false}
        savedRefs={new Set()}
      />
      <h2 className="text-xl font-semibold">{t.tabs.emergency}</h2>
      <FindCare
        t={t}
        lang={lang}
        mode="emergency"
        handlers={handlers}
        defaultArea="Mirpur, Dhaka"
        defaultWheelchair={false}
        savedRefs={new Set()}
      />
      <h2 className="text-xl font-semibold">{t.tabs.doctors}</h2>
      <Doctors
        t={t}
        lang={lang}
        doctors={SAMPLE_DOCTORS}
        specialtyNames={specialtyNames}
        savedRefs={new Set()}
        handlers={{
          request: async () => ({ ok: true, list: appointments }),
          save: async () => "sample-id",
        }}
        onRequested={setAppointments}
        onSaved={() => {}}
      />
      <h2 className="text-xl font-semibold">{t.tabs.mine}</h2>
      <MyCare
        t={t}
        lang={lang}
        appointments={appointments}
        places={places}
        prefs={{ area: "Mirpur, Dhaka", wheelchair: false }}
        news={appointments}
        handlers={{
          cancel: async () =>
            appointments.map((a) => ({ ...a, status: "cancelled" as const })),
          forget: async () => true,
          savePrefs: async () => true,
        }}
        onAppointments={setAppointments}
        onForgot={(id) => setPlaces((l) => l.filter((p) => p.id !== id))}
        onSeen={() => {}}
      />
    </div>
  );
}
