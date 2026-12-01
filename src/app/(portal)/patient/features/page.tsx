import type { Metadata } from 'next'
import Link from 'next/link'
import { FeatureGrid } from '@/components/FeatureGrid'
import { Icon } from '@/components/ui/Icon'
import { requirePortal } from '@/lib/auth/require-portal'
import { getDict } from '@/lib/i18n/server'

export const metadata: Metadata = { title: 'Features' }

/** Every feature by name. Each can be used through the chat, or opened here on its own. */
export default async function FeaturesPage() {
  await requirePortal('patient')
  const { dict } = await getDict()
  const t = dict.features
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
          <p className="text-body">{t.intro}</p>
        </div>
        <Link
          href="/patient"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-on-brand hover:opacity-90"
        >
          <Icon name="chat" className="h-4 w-4" />
          {t.back}
        </Link>
      </div>
      <FeatureGrid dict={dict} />
    </div>
  )
}
