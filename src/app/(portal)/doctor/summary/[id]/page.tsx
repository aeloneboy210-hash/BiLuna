import type { Metadata } from 'next'
import Link from 'next/link'
import { ConversationThread } from '@/components/consult/ConversationThread'
import { SummaryView } from '@/components/consult/SummaryView'
import { PortalShell } from '@/components/PortalShell'
import { Card } from '@/components/ui/Card'
import { Notice } from '@/components/ui/Notice'
import { requirePortal } from '@/lib/auth/require-portal'
import { sharedSummary, threadFor } from '@/lib/consult/store'
import { myDoctorDetails } from '@/lib/doctor/store'
import { redirect } from 'next/navigation'
import { getDict } from '@/lib/i18n/server'
import { formatDhaka } from '@/lib/ui/dhaka-time'

export const metadata: Metadata = { title: 'Shared summary' }

/** One summary a patient shared. If the patient stops sharing, this page stops opening (the database refuses). */
export default async function SharedSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePortal('doctor')
  if ((await myDoctorDetails())?.status !== 'approved') redirect('/doctor')
  const { id } = await params
  const { dict, lang } = await getDict()
  const summary = /^[0-9a-f-]{36}$/i.test(id) ? await sharedSummary(id) : null
  // Not shared any more (or never was): a plain message instead of an error page. This is the moment in the
  // demo where the patient stops sharing and the doctor loses access.
  if (!summary) {
    return (
      <PortalShell
        icon="stethoscope"
        portalName={dict.portals.doctor.name}
        title={dict.doctor.stoppedTitle}
        subtitle={dict.doctor.stoppedText}
      >
        <Card className="flex flex-col gap-3 p-6">
          <p className="text-body">{dict.doctor.rule}</p>
          <Link href="/doctor" className="self-start text-sm font-semibold text-brand hover:underline">
            ← {dict.doctor.back}
          </Link>
        </Card>
      </PortalShell>
    )
  }
  const when = formatDhaka(summary.sharedAt, lang)
  const messages = await threadFor(summary.id, summary.doctorId).catch(() => [])

  return (
    <PortalShell
      icon="stethoscope"
      portalName={dict.portals.doctor.name}
      title={summary.patientName}
      subtitle={`${dict.doctor.summaryLabel} · ${dict.doctor.shared} ${when}`}
    >
      <Link href="/doctor" className="self-start text-sm font-semibold text-brand hover:underline">
        ← {dict.doctor.back}
      </Link>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <Card className="min-w-0 flex-[2] p-5 sm:p-6">
          <SummaryView content={summary.content} t={{ ...dict.summary, note: dict.summary.patientNote }} contentLang={summary.lang} />
        </Card>
        <aside className="flex min-w-0 flex-[1.2] flex-col gap-4 lg:sticky lg:top-24">
          <ConversationThread
            summaryId={summary.id}
            doctorId={summary.doctorId}
            viewer="doctor"
            otherName={summary.patientName}
            doctorName={session.displayName}
            initial={messages}
            canWrite
            lang={lang}
            t={dict.thread}
            tDanger={dict.health.danger}
          />
          <Notice>{dict.doctor.readOnly}</Notice>
        </aside>
      </div>
    </PortalShell>
  )
}
