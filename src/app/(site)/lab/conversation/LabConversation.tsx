"use client";

import { useState } from "react";
import { ConversationThread } from "@/components/consult/ConversationThread";
import { SummaryPanel } from "@/components/consult/SummaryPanel";
import { closeSheet, Sheet } from "@/components/ui/Sheet";
import type { DoctorCard } from "@/lib/consult/doctors";
import type { PatientSummary } from "@/lib/consult/store";
import type { ChatMessage } from "@/lib/consult/thread";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";

const DOCTOR_ID = "00000000-0000-4000-8000-0000000000d1";
const SUMMARY_ID = "00000000-0000-4000-8000-0000000000a1";

/** Preview test page only: the side sheet and both sides of the conversation, with made-up messages, no sign-in. */
export function LabConversation({
  dict,
  lang,
}: {
  dict: Dictionary;
  lang: Lang;
}) {
  const [open, setOpen] = useState(false);
  const [now] = useState(() => Date.now());
  const at = (minAgo: number) => new Date(now - minAgo * 60_000).toISOString();
  const messages: ChatMessage[] = [
    {
      id: 1,
      sender: "patient",
      body: "Hello doctor. The headache started three days ago and gets worse in the evening.",
      at: at(50),
    },
    {
      id: 2,
      sender: "doctor",
      body: "Thank you for the summary. Are you drinking enough water? Any trouble with your eyes?",
      at: at(42),
    },
    {
      id: 3,
      sender: "patient",
      body: "About four glasses a day. My eyes feel tired after the computer.",
      at: at(30),
    },
    {
      id: 4,
      sender: "doctor",
      body: "Please drink more water and take short breaks from the screen. If it continues past Sunday, come to the clinic.",
      at: at(12),
    },
  ];
  const doctors: DoctorCard[] = [
    {
      id: DOCTOR_ID,
      name: "Dr. Amina Test",
      specialty: "medicine",
      workplace: "Sample Clinic, Dhaka",
      languages: ["bn", "en"],
      bio: null,
    },
  ];
  const summary: PatientSummary = {
    id: SUMMARY_ID,
    lang,
    content: {
      concern: "Headache for three days, worse in the evening.",
      where: "Forehead",
      pain: "5 of 10",
      since: "3 days",
      symptoms: ["Tired eyes after the computer"],
      possibilities: [
        "Tension headache",
        "Eye strain",
        "Not drinking enough water",
      ],
      medicines: [],
      questions: ["What could be causing it?", "When should I come in?"],
      redFlags: [],
      note: "",
    },
    createdAt: at(60),
    sharedAt: at(55),
    doctorId: DOCTOR_ID,
    doctorName: "Dr. Amina Test",
    thread: {
      doctorId: DOCTOR_ID,
      doctorName: "Dr. Amina Test",
      messages,
      canWrite: true,
    },
    history: [
      { kind: "shared", at: at(55), doctorName: "Dr. Amina Test" },
      { kind: "opened", at: at(45), doctorName: "Dr. Amina Test" },
      { kind: "noted", at: at(42), doctorName: "Dr. Amina Test" },
    ],
  };
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Patient: the side sheet</h2>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex min-h-11 items-center gap-2 self-start rounded-full border border-brand bg-surface px-4 text-sm font-semibold text-brand hover:bg-soft"
        >
          📋 {dict.summary.button}
        </button>
        {open ? (
          <Sheet labelledBy="prep-title" onClose={() => setOpen(false)}>
            <SummaryPanel
              conversationId="00000000-0000-4000-8000-0000000000c1"
              initial={summary}
              onChange={() => undefined}
              doctors={doctors}
              lang={lang}
              onClose={() => closeSheet(() => setOpen(false))}
              t={dict.summary}
              tThread={dict.thread}
              tDanger={dict.health.danger}
              tSpecialties={dict.joinDoctor.specialties}
              lab
            />
          </Sheet>
        ) : null}
      </section>
      <section className="flex max-w-xl flex-col gap-3">
        <h2 className="text-xl font-bold">Doctor: the same conversation</h2>
        <ConversationThread
          summaryId={SUMMARY_ID}
          doctorId={DOCTOR_ID}
          viewer="doctor"
          otherName="Test Patient"
          doctorName="Dr. Amina Test"
          initial={messages}
          canWrite
          lang={lang}
          t={dict.thread}
          tDanger={dict.health.danger}
          lab
        />
      </section>
      <section className="flex max-w-xl flex-col gap-3">
        <h2 className="text-xl font-bold">Patient after sharing stopped</h2>
        <ConversationThread
          summaryId="00000000-0000-4000-8000-0000000000a2"
          doctorId={DOCTOR_ID}
          viewer="patient"
          otherName="Dr. Amina Test"
          doctorName="Dr. Amina Test"
          initial={messages.slice(0, 2)}
          canWrite={false}
          lang={lang}
          t={dict.thread}
          tDanger={dict.health.danger}
          lab
        />
      </section>
    </div>
  );
}
