import { redirect } from 'next/navigation'
import { resolveRedirect } from '@/lib/access/route-guard'
import { PORTALS, type Role } from '@/lib/portals'
import { getSession, type Session } from './session'

/**
 * Second gate behind the proxy. A portal page calls this before rendering anything,
 * so it stays protected even if the proxy is misconfigured or skipped.
 */
export async function requirePortal(portal: Role): Promise<Session> {
  const session = await getSession()
  const target = resolveRedirect(PORTALS[portal].home, session?.role ?? null)
  if (target) redirect(target)
  // Two-step sign-in is on but the code has not been given for this sign-in yet.
  if (session?.needsTwoStep) redirect('/two-step')
  // resolveRedirect returned null, so the session exists and its role owns this portal.
  // A new account must agree to the terms and privacy policy before using BiLuna.
  if (!session?.consented) redirect('/welcome')
  return session as Session
}

/** Any signed-in account, whatever its role (the welcome and account pages). */
export async function requireSignedIn(): Promise<Session> {
  const session = await getSession()
  if (!session) redirect('/sign-in')
  if (session.needsTwoStep) redirect('/two-step')
  return session
}
