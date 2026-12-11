import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/manrope'
import '@fontsource-variable/space-grotesk'
import '@fontsource/hind-siliguri/400.css'
import '@fontsource/hind-siliguri/500.css'
import '@fontsource/hind-siliguri/600.css'
import '@fontsource/hind-siliguri/700.css'
import './globals.css'
import { Suspense } from 'react'
import { DemoBanner } from '@/components/DemoBanner'
import { NavLoader } from '@/components/NavLoader'
import { getSession } from '@/lib/auth/session'
import { IdleSignOut } from '@/components/security/IdleSignOut'
import { getDict } from '@/lib/i18n/server'
import { getA11y } from '@/lib/a11y/server'
import { a11yClasses } from '@/lib/a11y/prefs'

export const metadata: Metadata = {
  title: { default: 'BiLuna — Your Personal Healthcare AI Companion', template: '%s · BiLuna' },
  description:
    'BiLuna is a free healthcare AI companion for Bangladesh, in Bangla and English. Tell it how you feel and get clear, safe next steps. Not a replacement for a doctor.',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffffff' }

/**
 * Shared by every page: language, fonts, background and the top banner. The shared demo accounts see
 * "Demo — fictional data"; everyone else the reminder that BiLuna is an AI, not a doctor.
 */
export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const [{ lang, dict }, session, a11y] = await Promise.all([getDict(), getSession(), getA11y()])

  return (
    <html lang={lang} className={`h-full antialiased ${a11yClasses(a11y)}`.trim()}>
      <body className="flex min-h-full flex-col">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
        >
          {dict.nav.skip}
        </a>
        {session?.isDemo ? <DemoBanner text={dict.banner} /> : null}
        {children}
        {session && !session.needsTwoStep ? <IdleSignOut /> : null}
        <Suspense fallback={null}>
          <NavLoader label={dict.nav.loading} />
        </Suspense>
      </body>
    </html>
  )
}
