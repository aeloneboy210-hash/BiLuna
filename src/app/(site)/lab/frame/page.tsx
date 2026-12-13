import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PatientFrame, type FrameLink } from "@/components/frame/PatientFrame";
import { ChatPanel } from "@/components/health/ChatPanel";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { getDict, replyLabels } from "@/lib/i18n/server";
import { labSend } from "../chat/actions";

export const metadata: Metadata = {
  title: "Test frame",
  robots: { index: false },
};
export const maxDuration = 300;

/** Preview links only (404 on the live site): the patient app frame and chat, with no sign-in and nothing saved. */
export default async function LabFramePage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  if (!labAllowed()) notFound();
  // ?role=doctor shows the doctor's version of the frame.
  const doctor = (await searchParams).role === "doctor";
  const { dict, lang } = await getDict();
  const features: FrameLink[] = doctor
    ? [
        { href: "/doctor", icon: "home", label: dict.nav.doctorPortal },
        { href: "/roadmap", icon: "map", label: dict.nav.roadmap },
      ]
    : [
        {
          href: "/patient/dashboard",
          icon: "home",
          label: dict.frame.dashboard,
        },
        {
          href: "/patient/features",
          icon: "sparkles",
          label: dict.frame.allFeatures,
        },
      ];
  const now = new Date().toISOString();
  return (
    <div className="fixed inset-0 z-30 bg-white">
      <PatientFrame
        dict={dict}
        lang={lang}
        displayName={doctor ? "Test Doctor" : "Test Patient"}
        conversations={[
          {
            id: "00000000-0000-4000-8000-000000000001",
            title: "Headache for three days (sample)",
            createdAt: now,
          },
          {
            id: "00000000-0000-4000-8000-000000000002",
            title: "What is my blood report saying? (sample)",
            createdAt: now,
          },
        ]}
        features={features}
        chatMode
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <ChatPanel
            conversationId={null}
            initial={[]}
            feedback={{}}
            firstQuestion=""
            t={dict.health}
            lang={lang}
            emergency={dict.common.emergency}
            summary={null}
            doctors={[]}
            tSummary={dict.summary}
            tReview={dict.review}
            tThread={dict.thread}
            tSpecialties={dict.joinDoctor.specialties}
            lab={labSend.bind(null, "none")}
            replyLabels={replyLabels()}
            heading={dict.features.chatTitle}
            tAssistant={dict.assistant}
            intro={dict.features.chatIntro}
          />
        </div>
      </PatientFrame>
    </div>
  );
}
