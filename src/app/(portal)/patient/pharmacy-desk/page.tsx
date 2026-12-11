import type { Metadata } from 'next'
import Link from 'next/link'
import { PharmacyDesk } from '@/components/pharmacy/PharmacyDesk'
import { StockEditor } from '@/components/pharmacy/Stock'
import { PharmacyJoinForm } from '@/components/pharmacy/JoinForms'
import { Card } from '@/components/ui/Card'
import { Notice } from '@/components/ui/Notice'
import { requirePortal } from '@/lib/auth/require-portal'
import { getDict } from '@/lib/i18n/server'
import { myPharmacy, myStock, pharmacyInbox } from '@/lib/pharmacy/store'

export const metadata: Metadata = { title: 'Pharmacy desk', robots: { index: false } }
export const dynamic = 'force-dynamic'

/**
 * Add a pharmacy, wait for the owner's check, then answer medicine lists. The database gives the inbox only to the
 * owner of an approved pharmacy, and never the patient's name.
 */
export default async function PharmacyDeskPage() {
  const session = await requirePortal('patient')
  const { dict, lang } = await getDict()
  const p = dict.pharmacy
  const t = p.desk
  const mine = await myPharmacy()
  const [inbox, stock] = mine?.status === 'approved' ? await Promise.all([pharmacyInbox(), myStock()]) : [null, null]
  const start = mine ? { name: mine.name, area: mine.area, address: mine.address, licence: mine.licence, phone: mine.phone } : undefined

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Link href="/patient/medicine" className="self-start text-sm font-semibold text-brand hover:underline">
        ← {t.back}
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">🏪 {mine ? `${t.pharmacyTitle}: ${mine.name}` : p.join.pharmacyTitle}</h1>
        <Notice>{mine ? t.pharmacyIntro : p.join.pharmacyIntro}</Notice>
      </div>
      {!mine ? (
        <Card className="p-5 sm:p-6">
          {session.isDemo ? <p className="text-sm font-semibold text-warn">{p.join.errors.demoAccount}</p> : <PharmacyJoinForm t={p.join} />}
        </Card>
      ) : mine.status === 'pending' ? (
        <Card className="flex flex-col gap-3 p-5 sm:p-6">
          <h2 className="text-xl font-semibold">⏳ {t.waitingTitle}</h2>
          <p className="text-body">{t.waitingText.replace('{what}', t.licenceWhat)}</p>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
            <dt className="font-semibold text-muted">{p.join.name}</dt>
            <dd className="text-ink">{mine.name}</dd>
            <dt className="font-semibold text-muted">{p.join.area}</dt>
            <dd className="text-ink">{mine.area}</dd>
            <dt className="font-semibold text-muted">{p.join.address}</dt>
            <dd className="text-ink">{mine.address}</dd>
            <dt className="font-semibold text-muted">{p.join.licence}</dt>
            <dd className="font-mono text-ink">{mine.licence}</dd>
            {mine.phone ? (
              <>
                <dt className="font-semibold text-muted">{p.admin.phone}</dt>
                <dd className="text-ink">{mine.phone}</dd>
              </>
            ) : null}
          </dl>
        </Card>
      ) : mine.status === 'rejected' ? (
        <>
          <Card className="flex flex-col gap-2 border-danger/30 p-5">
            <h2 className="text-xl font-semibold">{t.rejectedTitle}</h2>
            <p className="font-semibold text-ink">{t.rejectedText}</p>
            <p className="text-body">{mine.reason}</p>
            <p className="text-sm text-muted">{t.resend}</p>
          </Card>
          <Card className="p-5 sm:p-6">
            <PharmacyJoinForm t={p.join} start={start} />
          </Card>
        </>
      ) : (
        <>
          <PharmacyDesk t={t} status={p.send.status} lang={lang} initial={inbox ?? []} />
          <section className="flex flex-col gap-3 border-t border-line pt-6">
            <h2 className="text-xl font-semibold">{p.stockDesk.title}</h2>
            <p className="text-sm text-body">{p.stockDesk.intro}</p>
            <StockEditor t={p.stockDesk} lang={lang} initial={stock ?? []} />
          </section>
        </>
      )}
    </div>
  )
}
