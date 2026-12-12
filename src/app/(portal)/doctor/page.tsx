import type { Metadata } from "next";
import { PortalShell } from "@/components/PortalShell";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { StatTile } from "@/components/ui/StatTile";
import { requirePortal } from "@/lib/auth/require-portal";
import Link from "next/link";
import { parseTab, splitShared } from "@/lib/consult/doctors";
import { sharedWithMe } from "@/lib/consult/store";
import { CheckedBadge } from "@/components/consult/SummaryPanel";
import { DoctorTabs } from "@/components/doctor/DoctorTabs";
import { DoctorWaiting } from "@/components/doctor/DoctorWaiting";
import { myDoctorDetails } from "@/lib/doctor/store";
import { getDict } from "@/lib/i18n/server";
import { formatDhaka } from "@/lib/ui/dhaka-time";
import { AppointmentRequests } from "@/components/navigator/AppointmentRequests";
import { doctorRequests } from "@/lib/navigator/store";

export const metadata: Metadata = { title: "Healthcare Professional Portal" };

export default async function DoctorPortal({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requirePortal("doctor");
  const { dict, lang } = await getDict();
  // Until the owner approves this doctor, only the "Waiting for check" page (the database shows them nothing anyway).
  const details = await myDoctorDetails();
  if (details?.status !== "approved") {
    if (details)
      return (
        <DoctorWaiting
          dict={dict}
          details={details}
          when={formatDhaka(details.submittedAt, lang)}
        />
      );
    return (
      <PortalShell
        icon="stethoscope"
        portalName={dict.portals.doctor.name}
        title={dict.joinDoctor.waitingTitle}
        subtitle={dict.joinDoctor.waitingText}
      >
        {null}
      </PortalShell>
    );
  }
  // Only summaries a patient chose to share, and still shares: the database decides.
  const [shared, requests] = await Promise.all([
    sharedWithMe(),
    doctorRequests(),
  ]);
  const dhakaDay = (iso: string) =>
    new Date(new Date(iso).getTime() + 6 * 3600_000).toISOString().slice(0, 10);
  const today = dhakaDay(new Date().toISOString());
  const newToday = shared.filter((s) => dhakaDay(s.sharedAt) === today).length;
  const when = (iso: string) => formatDhaka(iso, lang);
  const tab = parseTab((await searchParams).tab);
  const { fresh, answered } = splitShared(shared);
  const list = tab === "answered" ? answered : fresh;

  return (
    <PortalShell
      icon="stethoscope"
      portalName={dict.portals.doctor.name}
      title={`${dict.doctor.greeting}, ${session.displayName}`}
      subtitle={dict.doctor.heroSub}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatTile
          icon="share"
          value={shared.length}
          label={dict.doctor.sharedCount}
        />
        <StatTile
          icon="sparkles"
          value={newToday}
          label={dict.doctor.newToday}
        />
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-[2] flex-col gap-8">
          <AppointmentRequests
            t={dict.navigator}
            lang={lang}
            requests={requests}
          />
          <section
            aria-labelledby="shared-title"
            className="flex min-w-0 flex-col gap-4"
          >
            <div className="flex flex-col gap-1">
              <h2 id="shared-title" className="text-xl font-semibold">
                {dict.doctor.title}
              </h2>
              <p className="text-sm text-body">{dict.doctor.intro}</p>
            </div>
            {shared.length > 0 ? (
              <DoctorTabs
                tab={tab}
                counts={{ new: fresh.length, answered: answered.length }}
                labels={{
                  new: dict.doctor.tabNew,
                  answered: dict.doctor.tabAnswered,
                }}
                label={dict.doctor.title}
              />
            ) : null}
            {shared.length === 0 ? (
              <Card className="p-5 text-body">{dict.doctor.none}</Card>
            ) : list.length === 0 ? (
              <Card className="p-5 text-body">
                {tab === "new" ? dict.doctor.noneNew : dict.doctor.noneAnswered}
              </Card>
            ) : (
              <ul className="flex flex-col gap-3">
                {list.map((item, i) => (
                  <li
                    key={item.id}
                    className="motion-safe:animate-rise"
                    style={{ animationDelay: `${i * 80}ms` }}
                  >
                    <Link
                      href={`/doctor/summary/${item.id}`}
                      className="block rounded-2xl"
                    >
                      <Card interactive className="flex items-start gap-4 p-5">
                        <span
                          aria-hidden="true"
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand font-display text-lg font-bold text-on-brand"
                        >
                          {item.patientName.slice(0, 1)}
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                            <span className="font-display text-lg font-semibold">
                              {item.patientName}
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-sm text-muted">
                              <Icon name="calendar" className="h-4 w-4" />
                              {dict.doctor.shared} {when(item.sharedAt)}
                            </span>
                          </div>
                          <span className="text-xs font-semibold tracking-wide text-aqua uppercase">
                            {dict.doctor.summaryLabel}
                          </span>
                          <p className="leading-relaxed text-body">
                            {item.content.concern}
                          </p>
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-sm font-semibold text-brand">
                              {dict.doctor.open} →
                            </span>
                            {item.last?.sender === "doctor" ? (
                              <span className="rounded-full bg-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
                                ✅ {dict.doctor.replied} · {when(item.last.at)}
                              </span>
                            ) : item.last?.sender === "patient" ? (
                              <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-on-brand">
                                💬 {dict.doctor.patientWrote} ·{" "}
                                {when(item.last.at)}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </Card>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="flex min-w-0 flex-1 flex-col gap-4 lg:sticky lg:top-24">
          <Card className="flex flex-col gap-3 p-5">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-semibold">
                {dict.doctor.profile.title}
              </h2>
              <p className="text-sm text-body">{dict.doctor.profile.intro}</p>
            </div>
            <div className="flex flex-col gap-1.5 rounded-xl bg-soft p-3">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink">
                  {session.displayName}
                </span>
                <CheckedBadge
                  label={dict.summary.checked}
                  note={dict.summary.checkedNote}
                />
              </span>
              <span className="text-sm text-body">
                {[
                  dict.joinDoctor.specialties[
                    details.specialty as keyof typeof dict.joinDoctor.specialties
                  ] ?? details.specialty,
                  details.workplace,
                ].join(" · ")}
              </span>
              <span className="text-xs text-muted">
                {dict.summary.speaks}:{" "}
                {details.languages
                  .map((l) => dict.summary.langNames[l])
                  .join(", ")}
              </span>
              {details.bio ? (
                <p className="text-sm text-body">{details.bio}</p>
              ) : null}
            </div>
            <Link
              href="/doctor/profile"
              className="self-start text-sm font-semibold text-brand hover:underline"
            >
              {dict.doctor.profile.edit} →
            </Link>
          </Card>
          <Notice>{dict.doctor.rule}</Notice>
        </aside>
      </div>
    </PortalShell>
  );
}
