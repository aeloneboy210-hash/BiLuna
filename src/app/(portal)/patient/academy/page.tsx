import type { Metadata } from 'next'
import { AcademyView } from '@/components/academy/AcademyView'
import { parseTab } from '@/lib/academy/tabs'
import { listItems, listProjects } from '@/lib/academy/store'
import { requirePortal } from '@/lib/auth/require-portal'
import { getDict } from '@/lib/i18n/server'

export const metadata: Metadata = { title: 'BiLuna Academy' }

/** BiLuna Academy: explore, research, keep research projects and learn. Projects are the signed-in person's own. */
export default async function AcademyPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePortal('patient')
  const { dict, lang } = await getDict()
  const [projects, discoveries, sp] = await Promise.all([listProjects(), listItems(null), searchParams])
  return (
    <AcademyView
      t={dict.academy}
      danger={dict.health.danger}
      lang={lang}
      projects={projects}
      discoveries={discoveries ?? []}
      tab={parseTab(sp.tab)}
    />
  )
}
