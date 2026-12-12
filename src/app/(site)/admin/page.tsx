import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DecisionForm } from "@/components/doctor/DoctorForms";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { requireSignedIn } from "@/lib/auth/require-portal";
import type { Specialty } from "@/lib/doctor/apply";
import { BMDC_SEARCH_URL } from "@/lib/doctor/review";
import { doctorApplications, type DoctorApplication } from "@/lib/doctor/store";
import { getDict } from "@/lib/i18n/server";
import { formatDhaka, formatDay } from "@/lib/ui/dhaka-time";
import {
  pharmacistApplications,
  pharmacyApplications,
  type PharmacistApplicant,
  type PharmacyApplicant,
} from "@/lib/pharmacy/store";

import { OfficialDataCard } from "@/components/admin/OfficialDataCard";
import { AuditCheck } from "@/components/security/AuditCheck";
import { TwoStep } from "@/components/security/TwoStep";
import {
  adminRecordReports,
  adminSwitches,
  auditRecent,
  isAdminAccount,
} from "@/lib/security/store";
import {
  ReportDecisions,
  ServiceSwitches,
} from "@/components/security/AdminSecurity";
import { copies } from "@/lib/dgda/store";

const PCB_URL = "https://pcb.portal.gov.bd";
const DGDA_URL = "https://dgda.gov.bd";

export const metadata: Metadata = {
  title: "Doctor checks",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

/** The owner's check of healthcare professionals. Anyone else gets "not found": the database refuses them the list. */
export default async function AdminPage() {
  const session = await requireSignedIn();
  const list = await doctorApplications();
  if (!list) {
    // The owner's account signed in without two-step sign-in: the database refuses admin work until it is on.
    if (!session.isDemo && (await isAdminAccount())) {
      const { dict } = await getDict();
      const ts = dict.security;
      return (
        <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
          <h1 className="text-3xl font-bold">🛡️ {ts.admin.gateTitle}</h1>
          <Notice>{ts.admin.gateIntro}</Notice>
          <Card className="flex flex-col gap-3 p-6">
            <h2 className="text-xl font-bold">{ts.twoStep.title}</h2>
            <TwoStep t={ts} on={session.twoStep} demo={false} />
          </Card>
        </div>
      );
    }
    notFound();
  }
  const [pharmacists, pharmacies, copyList, audit, switches, reports] =
    await Promise.all([
      pharmacistApplications(),
      pharmacyApplications(),
      copies(),
      auditRecent(50),
      adminSwitches(),
      adminRecordReports(),
    ]);
  const { dict, lang } = await getDict();
  const ta = dict.security.admin;
  const tp = dict.pharmacy.admin;
  const to = dict.official.admin;
  const copyRow = (name: "dgda_register" | "dgda_alerts") => {
    const c = copyList.find((x) => x.name === name);
    return c
      ? to.copied
          .replace("{date}", formatDay(c.copiedAt, lang))
          .replace(
            "{n}",
            c.rows.toLocaleString(lang === "bn" ? "bn-BD" : "en-US"),
          )
      : to.never;
  };
  const t = dict.admin;
  const groups: { key: "pending" | "approved" | "rejected"; title: string }[] =
    [
      { key: "pending", title: t.waiting },
      { key: "approved", title: t.approved },
      { key: "rejected", title: t.rejected },
    ];
  const when = (iso: string) => formatDhaka(iso, lang);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">🛡️ {t.title}</h1>
        <Notice>{t.intro}</Notice>
      </div>
      {groups.map(({ key, title }) => {
        const items = list.filter((d) => d.status === key);
        return (
          <section
            key={key}
            aria-labelledby={`g-${key}`}
            className="flex flex-col gap-3"
          >
            <h2 id={`g-${key}`} className="text-xl font-semibold">
              {title} <span className="text-muted">({items.length})</span>
            </h2>
            {items.length === 0 ? (
              <Card className="p-5 text-body">{t.none}</Card>
            ) : (
              <ul className="flex flex-col gap-3">
                {items.map((d) => (
                  <li key={d.id}>
                    <Applicant
                      d={d}
                      t={t}
                      specialties={dict.joinDoctor.specialties}
                      when={when}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <section
        aria-labelledby="g-official"
        className="flex flex-col gap-3 border-t border-line pt-6"
      >
        <h2 id="g-official" className="text-2xl font-bold">
          🏛️ {to.title}
        </h2>
        <p className="text-sm text-body">{to.intro}</p>
        <OfficialDataCard
          t={to}
          rows={{
            register: copyRow("dgda_register"),
            alerts: copyRow("dgda_alerts"),
          }}
        />
      </section>

      <section
        aria-labelledby="g-pharmacists"
        className="flex flex-col gap-3 border-t border-line pt-6"
      >
        <h2 id="g-pharmacists" className="text-2xl font-bold">
          💊 {tp.pharmacistsTitle}{" "}
          <span className="text-muted">({(pharmacists ?? []).length})</span>
        </h2>
        <p className="text-sm text-body">{tp.pharmacistsIntro}</p>
        {(pharmacists ?? []).length === 0 ? (
          <Card className="p-5 text-body">{t.none}</Card>
        ) : (
          <ul className="flex flex-col gap-3">
            {(pharmacists ?? []).map((d) => (
              <li key={d.id}>
                <PharmacistCard
                  d={d}
                  t={t}
                  tp={tp}
                  statusText={statusText(t)}
                  when={when}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="g-pharmacies"
        className="flex flex-col gap-3 border-t border-line pt-6"
      >
        <h2 id="g-pharmacies" className="text-2xl font-bold">
          🏪 {tp.pharmaciesTitle}{" "}
          <span className="text-muted">({(pharmacies ?? []).length})</span>
        </h2>
        <p className="text-sm text-body">{tp.pharmaciesIntro}</p>
        {(pharmacies ?? []).length === 0 ? (
          <Card className="p-5 text-body">{t.none}</Card>
        ) : (
          <ul className="flex flex-col gap-3">
            {(pharmacies ?? []).map((p) => (
              <li key={p.id}>
                <PharmacyCard
                  p={p}
                  t={t}
                  tp={tp}
                  statusText={statusText(t)}
                  when={when}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="g-reports"
        className="flex flex-col gap-3 border-t border-line pt-6"
      >
        <h2 id="g-reports" className="text-2xl font-bold">
          📝 {dict.security.reports.title}{" "}
          <span className="text-muted">
            ({(reports ?? []).filter((r) => r.status === "open").length})
          </span>
        </h2>
        <ReportDecisions
          t={dict.security}
          lang={lang}
          initial={reports ?? []}
        />
      </section>

      <section
        aria-labelledby="g-switches"
        className="flex flex-col gap-3 border-t border-line pt-6"
      >
        <h2 id="g-switches" className="text-2xl font-bold">
          🔌 {dict.security.switches.title}
        </h2>
        <ServiceSwitches
          t={dict.security}
          lang={lang}
          initial={switches ?? []}
        />
      </section>

      <section
        aria-labelledby="g-audit"
        className="flex flex-col gap-3 border-t border-line pt-6"
      >
        <h2 id="g-audit" className="text-2xl font-bold">
          📜 {ta.auditTitle}
        </h2>
        <p className="text-sm text-body">{ta.auditIntro}</p>
        <AuditCheck t={ta} />
        {(audit ?? []).length === 0 ? (
          <Card className="p-5 text-body">{ta.none}</Card>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead className="bg-soft text-xs text-muted uppercase">
                <tr>
                  <th className="px-3 py-2">{ta.when}</th>
                  <th className="px-3 py-2">{ta.who}</th>
                  <th className="px-3 py-2">{ta.what}</th>
                  <th className="px-3 py-2">{ta.about}</th>
                </tr>
              </thead>
              <tbody>
                {(audit ?? []).map((a) => (
                  <tr key={a.id} className="border-t border-line">
                    <td className="px-3 py-2 whitespace-nowrap text-muted">
                      {when(a.at)}
                    </td>
                    <td className="px-3 py-2">
                      {dict.security.history.roles[
                        a.role as keyof typeof dict.security.history.roles
                      ] ?? a.role}
                    </td>
                    <td className="px-3 py-2 text-ink">
                      {dict.security.history.actions[a.action] ?? a.action}
                    </td>
                    <td className="px-3 py-2 text-body">
                      {a.action === "access_refused"
                        ? `${a.actorName ?? "—"} · ${a.objectId ?? ""}`
                        : a.action.startsWith("service_")
                          ? `${a.objectId ?? ""}${a.detail && typeof a.detail.reason === "string" ? ` · ${a.detail.reason}` : ""}`
                          : (a.subjectName ?? "—")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

type AdminT = Awaited<ReturnType<typeof getDict>>["dict"]["admin"];
type PharmacyAdminT = Awaited<
  ReturnType<typeof getDict>
>["dict"]["pharmacy"]["admin"];
const statusText = (t: AdminT) => ({
  pending: t.waiting,
  approved: t.approved,
  rejected: t.rejected,
});

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <dt className="font-semibold text-muted">{label}</dt>
      <dd className="break-words text-ink">{children}</dd>
    </>
  );
}

function PharmacistCard({
  d,
  t,
  tp,
  statusText,
  when,
}: {
  d: PharmacistApplicant;
  t: AdminT;
  tp: PharmacyAdminT;
  statusText: Record<PharmacistApplicant["status"], string>;
  when: (iso: string) => string;
}) {
  return (
    <Card
      className={`flex flex-col gap-4 p-5 ${d.status === "pending" ? "border-brand/40" : ""}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg font-semibold">{d.name}</span>
        <span className="text-sm font-semibold text-muted">
          {statusText[d.status]}
        </span>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <Row label={tp.regLabel}>
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-base font-semibold">
              {d.number}
            </span>
            <a
              href={PCB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand underline underline-offset-4"
            >
              {tp.regCheck} ↗
            </a>
          </span>
        </Row>
        <Row label={t.email}>{d.email}</Row>
        <Row label={t.workplace}>{d.workplace}</Row>
        <Row label={t.languages}>
          {d.languages
            .map((l) => (l === "bn" ? "বাংলা" : "English"))
            .join(", ")}
        </Row>
        <Row label={t.sent}>{when(d.submittedAt)}</Row>
        {d.reviewedAt ? (
          <Row label={t.decided}>
            {when(d.reviewedAt)}
            {d.reason ? ` · ${d.reason}` : ""}
          </Row>
        ) : null}
      </dl>
      <DecisionForm
        t={t}
        doctorId={d.id}
        current={d.status}
        kind="pharmacist"
      />
    </Card>
  );
}

function PharmacyCard({
  p,
  t,
  tp,
  statusText,
  when,
}: {
  p: PharmacyApplicant;
  t: AdminT;
  tp: PharmacyAdminT;
  statusText: Record<PharmacyApplicant["status"], string>;
  when: (iso: string) => string;
}) {
  return (
    <Card
      className={`flex flex-col gap-4 p-5 ${p.status === "pending" ? "border-brand/40" : ""}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg font-semibold">{p.name}</span>
        <span className="text-sm font-semibold text-muted">
          {statusText[p.status]}
        </span>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <Row label={tp.licenceLabel}>
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-base font-semibold">
              {p.licence}
            </span>
            <a
              href={DGDA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand underline underline-offset-4"
            >
              {tp.licenceCheck} ↗
            </a>
          </span>
        </Row>
        <Row label={tp.area}>{p.area}</Row>
        <Row label={tp.address}>{p.address}</Row>
        {p.phone ? <Row label={tp.phone}>{p.phone}</Row> : null}
        <Row label={tp.account}>
          {p.ownerName} · {p.email}
        </Row>
        <Row label={t.sent}>{when(p.submittedAt)}</Row>
        {p.reviewedAt ? (
          <Row label={t.decided}>
            {when(p.reviewedAt)}
            {p.reason ? ` · ${p.reason}` : ""}
          </Row>
        ) : null}
      </dl>
      <DecisionForm t={t} doctorId={p.id} current={p.status} kind="pharmacy" />
    </Card>
  );
}

function Applicant({
  d,
  t,
  specialties,
  when,
}: {
  d: DoctorApplication;
  t: Awaited<ReturnType<typeof getDict>>["dict"]["admin"];
  specialties: Record<Specialty, string>;
  when: (iso: string) => string;
}) {
  return (
    <Card
      className={`flex flex-col gap-4 p-5 ${d.status === "pending" ? "border-brand/40" : ""}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg font-semibold">{d.name}</span>
        <span className="text-sm text-muted">
          {specialties[d.specialty as Specialty] ?? d.specialty}
        </span>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="font-semibold text-muted">BMDC</dt>
        <dd className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-base font-semibold text-ink">
            {d.bmdc}
          </span>
          <a
            href={BMDC_SEARCH_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand underline underline-offset-4"
          >
            {t.bmdcCheck} ↗
          </a>
        </dd>
        <dt className="font-semibold text-muted">{t.email}</dt>
        <dd className="break-all text-ink">{d.email}</dd>
        <dt className="font-semibold text-muted">{t.workplace}</dt>
        <dd className="text-ink">{d.workplace}</dd>
        <dt className="font-semibold text-muted">{t.languages}</dt>
        <dd className="text-ink">
          {d.languages
            .map((l) => (l === "bn" ? "বাংলা" : "English"))
            .join(", ")}
        </dd>
        <dt className="font-semibold text-muted">{t.sent}</dt>
        <dd className="text-ink">{when(d.submittedAt)}</dd>
        {d.reviewedAt ? (
          <>
            <dt className="font-semibold text-muted">{t.decided}</dt>
            <dd className="text-ink">
              {when(d.reviewedAt)}
              {d.reason ? ` · ${d.reason}` : ""}
            </dd>
          </>
        ) : null}
      </dl>
      <DecisionForm t={t} doctorId={d.id} current={d.status} />
    </Card>
  );
}
