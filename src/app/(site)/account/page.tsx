import type { Metadata } from "next";
import { AccountForm, DeleteForm } from "@/components/account/AccountForms";
import { buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { requireSignedIn } from "@/lib/auth/require-portal";
import { getDict } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { isAdminAccount, myBilunaId } from "@/lib/security/store";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = { title: "Your account" };

/** Name, language, download everything, delete everything. Demo accounts can only look. */
export default async function AccountPage() {
  const session = await requireSignedIn();
  const { lang, dict } = await getDict();
  const t = dict.account;
  const supabase = await createClient();
  const email = supabase
    ? ((await supabase.auth.getUser()).data.user?.email ?? "")
    : "";
  // Only the owner's account: the database says who the admin is.
  const admin = !session.isDemo && (await isAdminAccount());
  const bilunaId = await myBilunaId();

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <h1 className="text-3xl font-bold">{t.title}</h1>
      {admin ? (
        <Link href="/admin" className="block rounded-2xl">
          <Card
            interactive
            className="flex items-center gap-4 border-brand/40 p-5"
          >
            <span aria-hidden="true" className="text-3xl">
              🛡️
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-display text-lg font-semibold">
                {dict.admin.title}
              </span>
              <span className="text-sm text-body">{dict.admin.linkText}</span>
            </span>
            <Icon name="arrowRight" className="h-5 w-5 text-brand" />
          </Card>
        </Link>
      ) : null}
      {bilunaId ? (
        <p className="text-sm text-body">
          {dict.security.id.title}:{" "}
          <span className="font-mono font-bold tracking-wider text-brand select-all">
            {bilunaId}
          </span>
        </p>
      ) : null}
      <Link href="/account/privacy" className="block rounded-2xl">
        <Card interactive className="flex items-center gap-4 p-5">
          <span aria-hidden="true" className="text-3xl">
            🔒
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-display text-lg font-semibold">
              {dict.security.link.title}
            </span>
            <span className="text-sm text-body">{dict.security.link.text}</span>
          </span>
          <Icon name="arrowRight" className="h-5 w-5 text-brand" />
        </Card>
      </Link>
      {session.isDemo ? (
        <p
          role="note"
          className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm font-semibold text-warn"
        >
          {t.demoNote}
        </p>
      ) : null}
      <Card className="flex flex-col gap-4 p-6">
        <p className="text-sm text-body">
          <span className="font-semibold text-ink">{t.email}:</span> {email}
        </p>
        {session.isDemo ? (
          <p className="text-sm text-body">
            <span className="font-semibold text-ink">{t.name}:</span>{" "}
            {session.displayName}
          </p>
        ) : (
          <AccountForm
            t={t}
            name={session.displayName}
            lang={session.lang ?? lang}
          />
        )}
      </Card>
      {session.isDemo ? null : (
        <>
          <Card className="flex flex-col gap-3 p-6">
            <h2 className="text-xl font-bold">{t.downloadTitle}</h2>
            <p className="text-sm text-body">{t.downloadText}</p>
            {/* A plain link: the browser saves the file. */}
            <a
              href="/account/download"
              download
              className={buttonClass("secondary", "self-start")}
            >
              ⬇️ {t.download}
            </a>
          </Card>
          <div id="delete" className="scroll-mt-24">
            <Card className="flex flex-col gap-3 border-danger/30 p-6">
              <h2 className="text-xl font-bold text-danger">{t.deleteTitle}</h2>
              <p className="text-sm text-body">{t.deleteText}</p>
              <DeleteForm t={t} />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
