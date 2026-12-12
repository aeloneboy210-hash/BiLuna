import type { Metadata } from "next";
import Link from "next/link";
import { ChatPanel } from "@/components/health/ChatPanel";
import { ConversationList } from "@/components/health/ConversationList";
import { Icon } from "@/components/ui/Icon";
import { IconTile } from "@/components/ui/IconTile";
import { requirePortal } from "@/lib/auth/require-portal";
import {
  doctorsToShareWith,
  summaryForConversation,
} from "@/lib/consult/store";
import { FEATURES, featurePanel, parseFeature } from "@/lib/features";
import { getMessages, listConversations } from "@/lib/health/chat-store";
import { getDict, replyLabels } from "@/lib/i18n/server";
import { feedbackFor, getProfile } from "@/lib/intelligence/store";
import { profileFilled } from "@/lib/health/profile-prompt";
import { myInvites } from "@/lib/medicine/store";

export const metadata: Metadata = { title: "Patient Portal" };

// The model gets up to 25 seconds, retried once; leave room for both.
export const maxDuration = 300;

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * The Patient Portal opens on the BiLuna chat. `?f=` opens one feature on its own: the chat with that tool
 * already open and the feature's name above it.
 */
export default async function PatientHome({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requirePortal("patient");
  const { dict, lang } = await getDict();
  const params = await searchParams;
  const c =
    typeof params.c === "string" && UUID.test(params.c) ? params.c : null;
  const q = typeof params.q === "string" ? params.q.slice(0, 2000) : "";
  const tool = parseFeature(params.f);
  const feature = tool ? FEATURES.find((f) => f.id === tool)! : null;
  const tf = dict.features;

  const conversations = await listConversations();
  const owned = c && conversations.some((x) => x.id === c) ? c : null;
  const messages = owned ? await getMessages(owned) : [];
  const feedback = await feedbackFor(
    messages.filter((m) => m.author === "biluna").map((m) => m.id),
  );

  // A family-helper invitation, delivered inside BiLuna: shown here so it is seen at once.
  const invites = await myInvites().catch(() => []);
  // A mostly empty profile, or one BiLuna may not use: the empty chat invites the person to complete it.
  const profile = await getProfile().catch(() => null);
  const nudge =
    !profile?.useInChat || profileFilled(profile) < 6
      ? dict.intelligence.nudge
      : null;
  const th = dict.medicine.helpers;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {invites.length ? (
        <Link
          href="/patient/medicine#family"
          className="mx-auto mt-3 flex w-[calc(100%-1.5rem)] max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-brand/40 bg-tint/60 px-4 py-3 hover:border-brand"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Icon name="users" className="h-5 w-5 shrink-0 text-brand" />
            {th.banner.replace(
              "{who}",
              invites[0].patientUsername
                ? `${invites[0].patientName} (@${invites[0].patientUsername})`
                : invites[0].patientName,
            )}
          </span>
          <span className="text-sm font-bold text-brand">
            {th.bannerOpen} →
          </span>
        </Link>
      ) : null}
      {feature && tool && tool !== "body" ? (
        <div className="mx-auto flex w-full max-w-3xl items-start gap-3 px-3 pt-4 sm:px-5">
          <span className="feature-icon">
            <IconTile name={feature.icon} />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="self-start rounded-full bg-soft px-2.5 py-0.5 text-xs font-bold tracking-wide text-brand uppercase">
              {tf.cards[tool].tag}
            </span>
            <h1 className="text-xl font-bold sm:text-2xl">
              {tf.cards[tool].title}
            </h1>
            <p className="text-sm text-body">{tf.hints[tool]}</p>
          </div>
        </div>
      ) : null}
      {session.role === "patient" ? (
        <ChatPanel
          key={`${owned ?? "new"}-${tool ?? ""}`}
          conversationId={owned}
          initial={messages.map(({ id, author, body }) => ({
            id,
            author,
            body,
          }))}
          feedback={feedback}
          firstQuestion={owned ? "" : q}
          startPanel={tool ? featurePanel(tool) : null}
          rx={dict.medicine.rx}
          t={dict.health}
          lang={lang}
          emergency={dict.common.emergency}
          summary={owned ? await summaryForConversation(owned) : null}
          doctors={await doctorsToShareWith().catch(() => [])}
          isDemo={session.isDemo}
          tSummary={dict.summary}
          tReview={dict.review}
          tSpecialties={dict.joinDoctor.specialties}
          tThread={dict.thread}
          replyLabels={replyLabels()}
          heading={tf.chatTitle}
          tAssistant={dict.assistant}
          nudge={nudge}
          intro={tf.chatIntro}
        />
      ) : (
        // A doctor using BiLuna for their own health keeps the earlier layout, with past chats beside the chat.
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[17rem_1fr]">
          <ConversationList
            conversations={conversations}
            activeId={owned}
            t={dict.health}
          />
          <ChatPanel
            key={`${owned ?? "new"}-${tool ?? ""}`}
            conversationId={owned}
            initial={messages.map(({ id, author, body }) => ({
              id,
              author,
              body,
            }))}
            feedback={feedback}
            firstQuestion={owned ? "" : q}
            startPanel={tool ? featurePanel(tool) : null}
            rx={dict.medicine.rx}
            t={dict.health}
            lang={lang}
            emergency={dict.common.emergency}
            summary={owned ? await summaryForConversation(owned) : null}
            doctors={await doctorsToShareWith().catch(() => [])}
            isDemo={session.isDemo}
            tSummary={dict.summary}
            tReview={dict.review}
            tSpecialties={dict.joinDoctor.specialties}
            tThread={dict.thread}
            replyLabels={replyLabels()}
            heading={tf.chatTitle}
            tAssistant={dict.assistant}
            intro={tf.chatIntro}
          />
        </div>
      )}
    </div>
  );
}
