import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { PortalShell } from '@/components/PortalShell'
import { CardReviewer } from '@/components/doctor/CardReviewer'
import { requirePortal } from '@/lib/auth/require-portal'
import { myDoctorDetails } from '@/lib/doctor/store'
import { getDict } from '@/lib/i18n/server'
import { CATALOG, type CardId } from '@/lib/knowledge/catalog'
import { cardChecks, myCardReviews } from '@/lib/knowledge/reviews'
import { cardOrder, cardVersions, pickCard, reviewState } from '@/lib/knowledge/version'

export const metadata: Metadata = { title: 'Guideline cards · Healthcare Professional Portal' }

/**
 * Continuous Knowledge Updates: a checked doctor reads the guideline cards one at a time and says whether each is
 * right. Cards no doctor has checked yet come first; after an answer the next waiting card opens.
 */
export default async function DoctorKnowledgePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requirePortal('doctor')
  const { dict, lang } = await getDict()
  const t = dict.doctor.cards
  const details = await myDoctorDetails()
  if (details?.status !== 'approved') redirect('/doctor')
  const asked = [(await searchParams).card].flat()[0]
  const versions = cardVersions()
  const [mine, checks] = await Promise.all([myCardReviews(), cardChecks()])
  const state = (id: CardId) => reviewState(mine[id], versions[id])
  const waiting = (id: CardId) => state(id) === 'todo' || state(id) === 'updated'
  const order = cardOrder(
    CATALOG.map((c) => c.id),
    state,
    (id) => !!checks[id],
  )
  const answered = order.filter((id) => !waiting(id)).length
  const current = pickCard(order, asked, waiting)
  // "Skip": the next waiting card after this one (wrapping round), never this one again.
  const later = current ? [...order.slice(order.indexOf(current) + 1), ...order.slice(0, order.indexOf(current))].find(waiting) : undefined

  return (
    <PortalShell icon="stethoscope" portalName={dict.portals.doctor.name} title={t.title} subtitle={t.perCard}>
      <CardReviewer
        t={t}
        lang={lang}
        order={order}
        states={Object.fromEntries(order.map((id) => [id, state(id)])) as Record<CardId, ReturnType<typeof state>>}
        checkedByAnyone={Object.fromEntries(order.map((id) => [id, !!checks[id]])) as Record<CardId, boolean>}
        current={current}
        startNote={current && state(current) === 'change' ? (mine[current]?.note ?? null) : null}
        skipTo={later ?? null}
        answered={answered}
      />
    </PortalShell>
  )
}
