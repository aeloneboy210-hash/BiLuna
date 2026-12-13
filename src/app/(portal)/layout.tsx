import { PortalFrame } from "@/components/portal/PortalFrame";
import { getSession } from "@/lib/auth/session";
import { getDict } from "@/lib/i18n/server";
import { listConversations } from "@/lib/health/chat-store";

/**
 * The frame for the three portals (patients and doctors share the chat-app frame). Each portal page still checks the role itself (requirePortal),
 * so a missing session here only means the page will redirect before showing anything.
 */
export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ lang, dict }, session] = await Promise.all([
    getDict(),
    getSession(),
  ]);
  if (!session) return <>{children}</>;

  const conversations =
    session.role === "patient" || session.role === "doctor"
      ? await listConversations().catch(() => [])
      : [];
  return (
    <PortalFrame
      session={session}
      dict={dict}
      lang={lang}
      conversations={conversations}
    >
      {children}
    </PortalFrame>
  );
}
