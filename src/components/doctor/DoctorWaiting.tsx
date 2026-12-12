import { PortalShell } from "@/components/PortalShell";
import { Card } from "@/components/ui/Card";
import { DoctorJoinForm } from "@/components/doctor/DoctorForms";
import type { MyDoctorDetails } from "@/lib/doctor/store";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Specialty } from "@/lib/doctor/apply";

/**
 * What a doctor sees until the owner approves them: "Waiting for check", or "Not approved" with the reason
 * and the form to send corrected details. No patient information is on this page (the database shows none).
 */
export function DoctorWaiting({
  dict,
  details,
  when,
}: {
  dict: Dictionary;
  details: MyDoctorDetails;
  when: string;
}) {
  const t = dict.joinDoctor;
  const rejected = details.status === "rejected";
  const specialty =
    t.specialties[details.specialty as Specialty] ?? details.specialty;
  return (
    <PortalShell
      icon="stethoscope"
      portalName={dict.portals.doctor.name}
      title={rejected ? t.rejectedTitle : `⏳ ${t.waitingTitle}`}
      subtitle={rejected ? t.resend : t.waitingText}
    >
      {rejected ? (
        <Card className="flex flex-col gap-2 border-danger/30 p-5">
          <p className="font-semibold text-ink">{t.rejectedText}</p>
          <p className="text-body">{details.reason}</p>
        </Card>
      ) : null}
      <Card className="flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="text-xl font-semibold">
          {rejected ? t.title : t.yourDetails}
        </h2>
        {rejected ? (
          <DoctorJoinForm
            t={t}
            start={{
              specialty: details.specialty,
              bmdc: details.bmdc,
              workplace: details.workplace,
              languages: details.languages,
            }}
          />
        ) : (
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]">
            <dt className="text-sm font-semibold text-muted">{t.specialty}</dt>
            <dd className="text-ink">{specialty}</dd>
            <dt className="text-sm font-semibold text-muted">{t.bmdc}</dt>
            <dd className="font-mono text-ink">{details.bmdc}</dd>
            <dt className="text-sm font-semibold text-muted">{t.workplace}</dt>
            <dd className="text-ink">{details.workplace}</dd>
            <dt className="text-sm font-semibold text-muted">{t.languages}</dt>
            <dd className="text-ink">
              {details.languages
                .map((l) => (l === "bn" ? "বাংলা" : "English"))
                .join(", ")}
            </dd>
            <dt className="text-sm font-semibold text-muted">{t.sentOn}</dt>
            <dd className="text-ink">{when}</dd>
          </dl>
        )}
      </Card>
    </PortalShell>
  );
}
