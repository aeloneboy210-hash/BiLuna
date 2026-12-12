import type { Metadata } from "next";
import Link from "next/link";
import { SignIns } from "@/components/security/SignIns";
import { TwoStep } from "@/components/security/TwoStep";
import { ReportMistake } from "@/components/security/ReportMistake";
import { buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { requireSignedIn } from "@/lib/auth/require-portal";
import { getDict } from "@/lib/i18n/server";
import {
  accessHistory,
  dataSummary,
  myBilunaId,
  myRecordReports,
  signIns,
} from "@/lib/security/store";

export const metadata: Metadata = { title: "Privacy & security" };
export const dynamic = "force-dynamic";

/** What BiLuna keeps about the person, who reached it, where they are signed in, and two-step sign-in. */
export default async function PrivacyPage() {
  const session = await requireSignedIn();
  const { dict, lang } = await getDict();
  const t = dict.security;
  const [summary, history, sessions, bilunaId, reports] = await Promise.all([
    dataSummary(),
    accessHistory(100),
    signIns(),
    myBilunaId(),
    myRecordReports(),
  ]);
  const num = (n: number) =>
    n.toLocaleString(lang === "bn" ? "bn-BD" : "en-GB");
  const when = (iso: string) =>
    new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));
  const kept = summary.filter((s) => s.n > 0);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">🔒 {t.title}</h1>
        <p className="text-body">{t.intro}</p>
        <p
          role="note"
          className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-ink"
        >
          {t.beta}{" "}
          <Link
            href="/security"
            className="font-semibold text-brand underline-offset-2 hover:underline"
          >
            {t.page.title}
          </Link>
        </p>
      </div>

      {bilunaId ? (
        <Card className="flex flex-col gap-2 p-6">
          <h2 className="text-xl font-bold">{t.id.title}</h2>
          <p className="font-mono text-2xl font-bold tracking-wider text-brand select-all">
            {bilunaId}
          </p>
          <p className="text-xs text-body">{t.id.note}</p>
        </Card>
      ) : null}

      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-xl font-bold">{t.keeps.title}</h2>
        {kept.length === 0 ? (
          <p className="text-sm text-body">{t.keeps.none}</p>
        ) : (
          <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {kept.map((s) => (
              <div
                key={s.kind}
                className="flex justify-between gap-3 border-b border-line py-1.5"
              >
                <dt className="text-body">{t.keeps.kinds[s.kind]}</dt>
                <dd className="font-semibold text-ink">{num(s.n)}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="text-xs text-body">{t.keeps.files}</p>
        {session.isDemo ? null : (
          <div className="flex flex-wrap gap-2">
            <a
              href="/account/download"
              download
              className={buttonClass("secondary")}
            >
              ⬇️ {t.keeps.download}
            </a>
            <Link href="/account#delete" className={buttonClass("secondary")}>
              {t.keeps.delete}
            </Link>
          </div>
        )}
      </Card>

      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-xl font-bold">{t.history.title}</h2>
        <p className="text-sm text-body">{t.history.intro}</p>
        {history.length === 0 ? (
          <p className="text-sm text-body">{t.history.none}</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {history.map((h, i) => {
              const role =
                t.history.roles[h.role as keyof typeof t.history.roles] ??
                h.role;
              const who = h.byMe
                ? t.history.you
                : h.name
                  ? `${role}: ${h.name}`
                  : role;
              return (
                <li
                  key={i}
                  className={`flex flex-col rounded-xl border p-3 text-sm ${h.byMe ? "border-line bg-surface" : "border-brand/30 bg-tint/40"}`}
                >
                  <span className="text-ink">
                    <b>{who}</b>{" "}
                    {t.history.actions[h.action] ?? t.history.other}
                  </span>
                  <span className="text-xs text-muted">{when(h.at)}</span>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      <div id="report" className="scroll-mt-24">
        <Card className="flex flex-col gap-3 p-6">
          <h2 className="text-xl font-bold">{t.report.title}</h2>
          <ReportMistake
            t={t}
            lang={lang}
            initial={reports}
            demo={session.isDemo}
          />
        </Card>
      </div>

      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-xl font-bold">{t.sessions.title}</h2>
        <SignIns t={t} lang={lang} initial={sessions} demo={session.isDemo} />
      </Card>

      <div id="two-step" className="scroll-mt-24">
        <Card className="flex flex-col gap-3 p-6">
          <h2 className="text-xl font-bold">{t.twoStep.title}</h2>
          <TwoStep t={t} on={session.twoStep} demo={session.isDemo} />
        </Card>
      </div>
    </div>
  );
}
