import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChatPanel } from "@/components/health/ChatPanel";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { getDict, replyLabels } from "@/lib/i18n/server";
import { LAB_PROFILES, type LabProfile } from "@/lib/lab/profiles";
import { featurePanel, parseFeature } from "@/lib/features";
import { labSend } from "./actions";

export const metadata: Metadata = {
  title: "Test chat",
  robots: { index: false },
};
export const maxDuration = 300;

const LABELS: Record<LabProfile, string> = {
  none: "No profile",
  penicillin: "Allergic to penicillin (fictional)",
  asthma: "Has asthma (fictional)",
};

/**
 * A test chat with no sign-in, on preview links only (it does not exist on the live site). The full BiLuna
 * path runs, but nothing is saved. A fictional health profile can be chosen to test the conflict check.
 */
export default async function LabChatPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!labAllowed()) notFound();
  const { dict, lang } = await getDict();
  const params = await searchParams;
  const p = params.profile;
  const tool = parseFeature(params.f);
  const profile: LabProfile =
    typeof p === "string" && p in LAB_PROFILES ? (p as LabProfile) : "none";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">Test chat</h1>
        <p className="text-sm text-body">
          Preview only: no sign-in, nothing is saved. Use made-up details only.
          Every reply uses the shared daily AI allowance.
        </p>
      </div>
      <nav
        aria-label="Test profile"
        className="flex flex-wrap items-center gap-2 text-sm"
      >
        <span className="font-semibold text-muted">Health profile:</span>
        {(Object.keys(LABELS) as LabProfile[]).map((k) => (
          <Link
            key={k}
            href={`/lab/chat?profile=${k}`}
            aria-current={k === profile ? "page" : undefined}
            className={`min-h-10 rounded-full border px-3 py-2 font-semibold ${k === profile ? "border-brand bg-brand text-on-brand" : "border-line text-brand hover:bg-soft"}`}
          >
            {LABELS[k]}
          </Link>
        ))}
      </nav>
      <ChatPanel
        key={`${profile}-${tool ?? ""}-${typeof params.q === "string" ? params.q.slice(0, 40) : ""}`}
        conversationId={null}
        initial={[]}
        feedback={{}}
        firstQuestion={
          typeof params.q === "string" ? params.q.slice(0, 2000) : ""
        }
        startPanel={tool ? featurePanel(tool) : null}
        rx={dict.medicine.rx}
        t={dict.health}
        lang={lang}
        emergency={dict.common.emergency}
        summary={null}
        doctors={[]}
        tSummary={dict.summary}
        tReview={dict.review}
        tSpecialties={dict.joinDoctor.specialties}
        tThread={dict.thread}
        replyLabels={replyLabels()}
        tAssistant={dict.assistant}
        isDemo
        lab={labSend.bind(null, profile)}
      />
    </div>
  );
}
