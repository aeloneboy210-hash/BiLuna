import { notFound } from "next/navigation";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { getDict } from "@/lib/i18n/server";
import { LabNavigatorDemo } from "./LabNavigatorDemo";

/** Preview links only (404 on the live site): Navigator's screens with sample doctors and a live map search. */
export default async function LabNavigatorPage() {
  if (!labAllowed()) notFound();
  const { dict, lang } = await getDict();
  return (
    <LabNavigatorDemo
      t={dict.navigator}
      lang={lang}
      specialtyNames={dict.joinDoctor.specialties}
    />
  );
}
