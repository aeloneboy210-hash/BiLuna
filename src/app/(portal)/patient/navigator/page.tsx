import type { Metadata } from "next";
import { NavigatorView } from "@/components/navigator/NavigatorView";
import { requirePortal } from "@/lib/auth/require-portal";
import { getDict } from "@/lib/i18n/server";
import { parseNavTab } from "@/lib/navigator/logic";
import {
  myAppointments,
  navigatorDoctors,
  navPrefs,
  savedPlaces,
} from "@/lib/navigator/store";

export const metadata: Metadata = { title: "BiLuna Navigator" };

/** BiLuna Navigator: find care, emergencies, BiLuna doctors and appointment requests, and the person's saved places. */
export default async function NavigatorPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requirePortal("patient");
  const { dict, lang } = await getDict();
  const [doctors, appointments, places, prefs, sp] = await Promise.all([
    navigatorDoctors(),
    myAppointments(),
    savedPlaces(),
    navPrefs(),
    searchParams,
  ]);
  return (
    <NavigatorView
      t={dict.navigator}
      lang={lang}
      tab={parseNavTab(sp.tab)}
      doctors={doctors}
      appointments={appointments}
      places={places}
      prefs={prefs}
      specialtyNames={dict.joinDoctor.specialties}
    />
  );
}
