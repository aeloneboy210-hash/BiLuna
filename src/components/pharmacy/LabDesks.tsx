'use client'

import { useState } from 'react'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { Lang } from '@/lib/i18n/lang'
import { PharmacyHandlersContext } from './handlers'
import { makeLabPharmacy, sampleDesk, sampleInbox } from './lab-pharmacy'
import { PharmacistDesk } from './PharmacistDesk'
import { PharmacyDesk } from './PharmacyDesk'

/** The two desks with made-up questions and lists, working only in this browser tab (preview links only). */
export function LabDesk({ kind, p, danger, lang }: { kind: 'pharmacist' | 'pharmacy'; p: Dictionary['pharmacy']; danger: Dictionary['health']['danger']; lang: Lang }) {
  const [handlers] = useState(() => makeLabPharmacy(lang))
  const [desk] = useState(sampleDesk)
  const [inbox] = useState(sampleInbox)
  return (
    <PharmacyHandlersContext.Provider value={handlers}>
      {kind === 'pharmacist' ? (
        <PharmacistDesk t={p.desk} tag={p.ask.pharmacistTag} replyErrors={p.ask.replyErrors} danger={danger} lang={lang} initial={desk} />
      ) : (
        <PharmacyDesk t={p.desk} status={p.send.status} lang={lang} initial={inbox} />
      )}
    </PharmacyHandlersContext.Provider>
  )
}
