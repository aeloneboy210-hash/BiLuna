import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Finances } from "@/components/economics/Finances";
import { requireSignedIn } from "@/lib/auth/require-portal";
import { adminLedger, freeUsage } from "@/lib/economics/store";
import { getDict } from "@/lib/i18n/server";
import { isAdminAccount } from "@/lib/security/store";

export const metadata: Metadata = {
  title: "BiLuna finances",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

/** The owner's BiLuna finances. The database refuses anyone else, and the owner without two-step sign-in. */
export default async function FinancesPage() {
  const session = await requireSignedIn();
  const ledger = await adminLedger();
  if (!ledger) {
    // The owner signed in without two-step sign-in: the admin page asks for it.
    if (!session.isDemo && (await isAdminAccount())) redirect("/admin");
    notFound();
  }
  const [usage, { dict, lang }] = await Promise.all([freeUsage(14), getDict()]);
  const t = dict.economics;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link
          href="/admin"
          className="text-sm font-semibold text-brand hover:underline"
        >
          ← {dict.admin.title}
        </Link>
        <h1 className="text-3xl font-bold">💰 {t.finances.title}</h1>
        <p className="text-body">{t.finances.intro}</p>
      </div>
      <Finances t={t} lang={lang} ledger={ledger} usage={usage} />
    </div>
  );
}
