import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LabDesk } from "@/components/pharmacy/LabDesks";
import { Notice } from "@/components/ui/Notice";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { getDict } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "Test pharmacist desk",
  robots: { index: false },
};

/** Preview links only (404 on the live site): the pharmacist desk with made-up requests, no sign-in, nothing saved. */
export default async function LabPharmacistDeskPage() {
  if (!labAllowed()) notFound();
  const { dict, lang } = await getDict();
  const t = dict.pharmacy.desk;
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <p className="rounded-xl bg-soft px-4 py-2 text-sm text-body">
        Demo without sign-in: what an approved pharmacist sees. The requests are
        made up, every button works only in this browser tab, and reloading
        starts again.
      </p>
      <Link
        href="/lab/medicine"
        className="self-start text-sm font-semibold text-brand hover:underline"
      >
        ← {t.back}
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">💊 {t.pharmacistTitle}</h1>
        <Notice>{t.pharmacistIntro}</Notice>
      </div>
      <LabDesk
        kind="pharmacist"
        p={dict.pharmacy}
        danger={dict.health.danger}
        lang={lang}
      />
    </main>
  );
}
