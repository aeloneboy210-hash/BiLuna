import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CardReviewer } from '@/components/doctor/CardReviewer'
import { labAllowed } from '@/lib/ai/lab-allowed'
import { getDict } from '@/lib/i18n/server'
import { CATALOG, type CardId } from '@/lib/knowledge/catalog'
import { cardOrder, pickCard, type ReviewState } from '@/lib/knowledge/version'

export const metadata: Metadata = { title: 'Test guideline cards', robots: { index: false } }

/** Preview links only (404 on the live site): the doctor's one-card-at-a-time check, with made-up progress. */
export default async function LabKnowledgePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!labAllowed()) notFound()
  const { dict, lang } = await getDict()
  const sample: Partial<Record<CardId, ReviewState>> = { fever: 'ok', cold: 'ok', diarrhoea: 'change', headache: 'updated' }
  const states = Object.fromEntries(CATALOG.map((c) => [c.id, sample[c.id] ?? 'todo'])) as Record<CardId, ReviewState>
  const others = { dengue: true, asthma: true } as Record<CardId, boolean>
  const order = cardOrder(
    CATALOG.map((c) => c.id),
    (id) => states[id],
    (id) => !!others[id],
  )
  const waiting = (id: CardId) => states[id] === 'todo' || states[id] === 'updated'
  const current = pickCard(order, [(await searchParams).card].flat()[0], waiting)
  const later = current ? [...order.slice(order.indexOf(current) + 1), ...order.slice(0, order.indexOf(current))].find(waiting) : undefined
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-bold">{dict.doctor.cards.title}</h1>
      <p className="text-body">Test page: made-up progress. Buttons here do not save.</p>
      <CardReviewer
        t={dict.doctor.cards}
        lang={lang}
        order={order}
        states={states}
        checkedByAnyone={others}
        current={current}
        startNote={current === 'diarrhoea' ? 'Add how much ORS for small children.' : null}
        skipTo={later ?? null}
        answered={order.filter((id) => !waiting(id)).length}
        base="/lab/knowledge"
      />
    </main>
  )
}
