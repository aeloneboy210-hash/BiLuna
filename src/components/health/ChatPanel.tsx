"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { rateReply, sendMessage } from "@/app/(portal)/patient/health/actions";
import { BodyCard, BodyPicker, PointChip } from "@/components/health/ChatBody";
import { AttachPanel } from "@/components/health/AttachPanel";
import { SummaryPanel } from "@/components/consult/SummaryPanel";
import { closeSheet, Sheet } from "@/components/ui/Sheet";
import type { DoctorCard } from "@/lib/consult/doctors";
import { EmergencyCard } from "@/components/health/EmergencyCard";
import type { PatientSummary } from "@/lib/consult/store";
import { attachmentLine, type Attachment } from "@/lib/health/attachment";
import { prepareAttachment } from "@/lib/health/attachment-client";
import { readsPrescription, RxFromChat } from "./RxFromChat";
import { detectDanger } from "@/lib/health/danger";
import { extractOptions } from "@/lib/health/options";
import { Icon } from "@/components/ui/Icon";
import {
  extractBodyTag,
  pointedLine,
  splitPointed,
  type BodyPoint,
} from "@/lib/body/chat-body";
import {
  chatLang as langOfChat,
  typedLang as langOfText,
} from "@/lib/health/lang-detect";
import { CONFIDENCE_PREFIX } from "@/lib/health/safety-filter";
import { SureMeter } from "./SureMeter";
import { splitConfidence } from "@/lib/health/sure-meter";
import { SourceList } from "./SourceList";
import { extractChecked, extractSources } from "@/lib/knowledge/catalog";
import { extractTrace, showsHow } from "@/lib/health/trace";
import { HowPanel } from "@/components/health/HowPanel";
import type { SendError, SendResult } from "@/lib/health/send";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import { useChatUI } from "@/components/frame/chat-ui";
import { ChatCard } from "@/components/assistant/ChatCard";
import { extractCard } from "@/lib/assistant/intent";

/** A mouse or trackpad: a computer with a real keyboard, not a phone. */
const hasKeyboard = () =>
  typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;

type Bubble = { id: string; author: "patient" | "biluna"; body: string };

/** The words under a reply (sources, ✔ line, How panel), in both languages: they follow the reply's language. */
export type ReplyLabels = Pick<
  Dictionary["health"],
  "sources" | "sourcesNote" | "sourcesChecked" | "sourcesUpdated" | "how"
>;

/** The test page's send: nothing is saved, so the chat so far goes with each message. */
export type LabSend = (input: {
  text: string;
  attachment: Attachment | null;
  lang: Lang;
  history: { author: "patient" | "biluna"; body: string }[];
}) => Promise<SendResult>;
type Rating = 1 | -1;

/** 👍 / 👎 under a reply. Saved for reviewed improvements only; never training data. */
function FeedbackButtons({
  messageId,
  initial,
  t,
}: {
  messageId: string;
  initial?: Rating;
  t: Dictionary["health"];
}) {
  const [rating, setRating] = useState<Rating | undefined>(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function rate(r: Rating) {
    if (busy || r === rating) return;
    setBusy(true);
    setFailed(false);
    const before = rating;
    setRating(r);
    const ok = await rateReply({ messageId, rating: r }).catch(() => false);
    if (!ok) {
      setRating(before);
      setFailed(true);
    }
    setBusy(false);
  }
  const base =
    "flex h-11 min-w-11 items-center justify-center rounded-full border px-2 text-sm transition-colors";
  return (
    <div
      className="mt-1.5 flex items-center gap-1.5 pl-1"
      role="group"
      aria-label={t.feedbackLabel}
    >
      <button
        type="button"
        onClick={() => rate(1)}
        aria-pressed={rating === 1}
        aria-label={t.helpful}
        className={`${base} ${rating === 1 ? "border-brand bg-brand text-on-brand" : "border-line text-muted hover:bg-soft"}`}
      >
        <span aria-hidden="true">👍</span>
      </button>
      <button
        type="button"
        onClick={() => rate(-1)}
        aria-pressed={rating === -1}
        aria-label={t.notHelpful}
        className={`${base} ${rating === -1 ? "border-brand bg-brand text-on-brand" : "border-line text-muted hover:bg-soft"}`}
      >
        <span aria-hidden="true">👎</span>
      </button>
      {failed ? (
        <span role="status" className="text-xs font-semibold text-warn">
          {t.feedbackFailed}
        </span>
      ) : rating ? (
        <span className="text-xs text-muted">{t.feedbackThanks}</span>
      ) : null}
    </div>
  );
}

/** BiLuna's reply as plain paragraphs, with the "How sure I am" line set apart. Markdown stars are dropped. */
function ReplyText({ body }: { body: string }) {
  const lines = body.replace(/\*\*/g, "").split("\n");
  return (
    <div className="flex flex-col gap-2">
      {lines.map((raw, i) => {
        const line = raw.replace(/^\s*[*-]\s+/, "• ").trim();
        if (!line) return null;
        const confidence = splitConfidence(line);
        return confidence ? (
          <SureMeter key={i} lang={confidence.lang} text={confidence.text} />
        ) : (
          <p key={i}>{line}</p>
        );
      })}
    </div>
  );
}

export function ChatPanel({
  conversationId: initialId,
  initial,
  feedback,
  firstQuestion,
  startPanel = null,
  t,
  lang,
  emergency,
  summary,
  doctors,
  isDemo = false,
  tSummary,
  tReview,
  tThread,
  tSpecialties,
  lab,
  replyLabels,
  rx,
  heading,
  intro,
  tAssistant,
  nudge,
}: {
  conversationId: string | null;
  initial: Bubble[];
  feedback: Record<string, Rating>;
  firstQuestion: string;
  /** A feature opened on its own starts with its tool open: the 3D body picker or the upload box. */
  startPanel?: "picker" | "attach" | null;
  t: Dictionary["health"];
  lang: Lang;
  emergency: string;
  summary: PatientSummary | null;
  /** Approved doctors this person can share a summary with, A to Z (empty when there are none yet). */
  doctors: DoctorCard[];
  /** The shared demo account: remind people to use made-up details only. */
  isDemo?: boolean;
  tSummary: Dictionary["summary"];
  tReview: Dictionary["review"];
  tThread: Dictionary["thread"];
  tSpecialties: Dictionary["joinDoctor"]["specialties"];
  /** Preview-only test page: replies come from this, nothing is saved, no summary or 👍/👎. */
  lab?: LabSend;
  /** English and Bangla words for under a reply; without them, the site's language is used. */
  replyLabels?: Record<Lang, ReplyLabels>;
  /** Words for "make medicine reminders from this prescription"; without them, that button is not shown. */
  rx?: Dictionary["medicine"]["rx"];
  /** The big greeting on an empty chat in the app frame. */
  heading?: string;
  intro?: string;
  /** Words for the cards the do-anything chat shows; without them, cards are not drawn. */
  tAssistant?: Dictionary["assistant"];
  /** On an empty chat: invite the person to complete their health profile (when it is mostly empty or switched off). */
  nudge?: { title: string; text: string; button: string } | null;
}) {
  const router = useRouter();
  // In the patient app frame the 3D body opens in the side panel (from the top bar or the + menu) and the
  // top bar's "Share with a doctor" opens the summary; on the test page the chat keeps its own panels.
  const ui = useChatUI();
  const [plusOpen, setPlusOpen] = useState(false);
  // Replies that arrived on this screen: only their cards offer "Add" or "Send", so an old card is never used twice.
  const [fresh, setFresh] = useState<string[]>([]);
  // The language BiLuna replies in: the language of the patient's latest message (an old chat goes on in
  // its own language), then whatever they type. Only the replies follow it; the page, its buttons and the
  // emergency card stay in the language chosen under Settings.
  const [typedLang, setTypedLang] = useState<Lang | null>(() =>
    langOfChat(initial),
  );
  const replyLang = typedLang ?? lang;
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [messages, setMessages] = useState<Bubble[]>(initial);
  const [conversationId, setConversationId] = useState(initialId);
  const [text, setText] = useState("");
  const [error, setError] = useState<SendError | null>(null);
  // Our own "waiting for BiLuna" flag. A transition would also wait for Next.js to reload the page
  // after the sign-in cookie refresh, keeping "thinking" on screen for seconds after the reply.
  const [pending, setPending] = useState(false);
  // Locks at once on the first tap, before the screen updates: a fast double tap sends only one message.
  const sending = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);
  const sentFirst = useRef(false);
  // The photo of a prescription BiLuna just explained, kept in this browser only, by the reply's id, so the
  // patient can make medicine reminders from it without uploading it again. Never saved.
  const [rxFiles, setRxFiles] = useState<Record<string, Attachment>>({});
  const [point, setPoint] = useState<BodyPoint | null>(null);
  // The chat's Consultation Prep summary, kept here so closing and reopening the panel does not remake it.
  const [prep, setPrep] = useState<PatientSummary | null>(summary);
  // A newer summary from the server (a new message arrived, seen after a refresh) replaces the one on screen.
  const [seenSummary, setSeenSummary] = useState(summary);
  if (seenSummary !== summary) {
    setSeenSummary(summary);
    const lastId = (s: PatientSummary | null) => s?.thread?.messages.at(-1)?.id;
    if (
      summary &&
      (summary.id !== prep?.id || lastId(summary) !== lastId(prep))
    )
      setPrep(summary);
  }
  // A report or prescription waiting to be sent (read once by BiLuna, never saved).
  const [file, setFile] = useState<Attachment | null>(null);
  const [preparing, setPreparing] = useState(false);
  // The care check under the newest answer: which reply the patient said they were happy with.
  const [cared, setCared] = useState<string | null>(null);
  // Emergency cards the patient closed with "I'm safe".
  const [safe, setSafe] = useState<string[]>([]);
  const openDanger = messages.some(
    (m) =>
      m.author === "patient" && !safe.includes(m.id) && detectDanger(m.body),
  );
  // Only one 3D view at a time: 'picker', a reply's id, or none. The newest reply's card starts open.
  const [open3d, setOpen3d] = useState<string | null>(() => {
    if (startPanel === "picker" && ui.inFrame) return null;
    if (startPanel) return startPanel;
    const last = initial[initial.length - 1];
    return last?.author === "biluna" && extractBodyTag(last.body).organ
      ? last.id
      : null;
  });
  const panelOpen =
    open3d === "picker" || open3d === "attach" || open3d === "summary";

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pending]);

  // A feature opened on its own as "3D body" opens the side panel in the app frame.
  useEffect(() => {
    if (startPanel === "picker" && ui.inFrame) ui.setBodyOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The top bar's "Share with a doctor".
  const shareSeen = useRef(ui.shareAsked);
  useEffect(() => {
    if (ui.shareAsked !== shareSeen.current) {
      shareSeen.current = ui.shareAsked;
      if (conversationId && !lab) queueMicrotask(() => setOpen3d("summary"));
    }
  }, [ui.shareAsked, conversationId, lab]);

  function send(raw: string, attached: Attachment | null = file) {
    const words = raw.trim();
    if ((!words && !point && !attached) || pending || sending.current) return;
    sending.current = true;
    // The pointed line uses the language of the words typed, so BiLuna replies in that language.
    const value = point
      ? `${pointedLine(point, langOfText(words) ?? replyLang)}${words ? `\n${words}` : ""}`
      : words;
    setError(null);
    // BiLuna answers in the language the patient writes in; a short "ok" or "3" keeps the current one.
    const typed = langOfText(words);
    if (typed) setTypedLang(typed);
    setText("");
    setPoint(null);
    setFile(null);
    // On a computer the typing goes on in the box; on a phone the keyboard closes, so the reply is seen.
    if (hasKeyboard()) inputRef.current?.focus();
    if (open3d === "picker" || open3d === "attach") setOpen3d(null);
    const shown = attached
      ? `${attachmentLine(attached.name)}${value ? `\n${value}` : ""}`
      : value;
    setMessages((m) => [
      ...m,
      { id: `local-${Date.now()}`, author: "patient", body: shown },
    ]);
    setPending(true);
    void (async () => {
      let result: Awaited<ReturnType<typeof sendMessage>>;
      try {
        result = lab
          ? await lab({
              text: value,
              attachment: attached,
              lang: typed ?? replyLang,
              // The chat before this message (the new bubble is not in this list yet).
              history: messages.map(({ author, body }) => ({ author, body })),
            })
          : await sendMessage({
              conversationId,
              text: value,
              attachment: attached,
              lang: typed ?? replyLang,
            });
      } catch {
        result = { ok: false, error: "error" };
      }
      setPending(false);
      sending.current = false;
      if (
        !lab &&
        result.conversationId &&
        result.conversationId !== conversationId
      ) {
        setConversationId(result.conversationId);
        window.history.replaceState(
          null,
          "",
          `/patient?c=${result.conversationId}`,
        );
      }
      if (result.ok) {
        setFresh((f) => [...f, result.reply.id]);
        const arrived = extractCard(result.reply.body).card;
        if (
          arrived?.kind === "open" &&
          arrived.feature === "body3d" &&
          ui.inFrame
        )
          ui.setBodyOpen(true);
        setMessages((m) => [
          ...m,
          { id: result.reply.id, author: "biluna", body: result.reply.body },
        ]);
        if (attached && rx && readsPrescription(result.reply.body))
          setRxFiles((f) => ({ [result.reply.id]: attached, ...f }));
        if (extractBodyTag(result.reply.body).organ) setOpen3d(result.reply.id);
      } else {
        setError(result.error);
        if (result.error === "empty" || result.error === "tooLong")
          setMessages((m) => m.slice(0, -1));
      }
      // Refresh the past-chats list in the background, so "thinking" ends as soon as the reply is shown.
      if (!lab) window.setTimeout(() => router.refresh(), 0);
    })();
  }

  // A question typed on the dashboard arrives as ?q= and is sent once.
  useEffect(() => {
    if (firstQuestion && !sentFirst.current) {
      sentFirst.current = true;
      send(firstQuestion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** A chosen file or a sample: shrink it in the browser, then send a sample at once or wait for the patient. */
  async function attach(blob: Blob, name: string, sendNow: boolean) {
    setError(null);
    setPreparing(true);
    try {
      const ready = await prepareAttachment(blob, name);
      if (typeof ready === "string") return setError(ready);
      setOpen3d(null);
      if (sendNow) {
        setPreparing(false);
        send("", ready);
      } else setFile(ready);
    } catch {
      setError("fileType");
    } finally {
      setPreparing(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(text);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends with a real keyboard. A phone keyboard has no Shift, so there Enter makes a new line and
    // the send button sends.
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.nativeEvent.isComposing &&
      hasKeyboard()
    ) {
      e.preventDefault();
      send(text);
    }
  }

  const framed = ui.inFrame;
  const sidePicker = framed && ui.bodyOpen;
  return (
    <div className={framed ? "flex min-h-0 flex-1" : "contents"}>
      <section
        // In the app frame the chat fills the screen beside the side panel. Elsewhere (the test page) it is a card:
        // with the body picker, attach box or doctor summary open, the card grows to fit it.
        className={
          framed
            ? "flex min-h-0 min-w-0 flex-1 flex-col"
            : `glass flex min-h-[32rem] flex-col rounded-2xl ${panelOpen ? "lg:min-h-[calc(100vh-16rem)]" : "lg:h-[calc(100vh-16rem)]"}`
        }
        aria-label={t.title}
        lang={lang}
      >
        <div
          className={
            framed
              ? "min-h-0 flex-1 overflow-y-auto"
              : `flex flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-6 ${panelOpen ? "lg:max-h-[45vh]" : ""}`
          }
          // A log: screen readers read each new message once, not the whole chat again when its words change.
          role="log"
          aria-live="polite"
          aria-relevant="additions"
        >
          <div
            className={
              framed
                ? "mx-auto flex w-full max-w-3xl flex-col gap-4 px-3 py-6 sm:px-5"
                : "contents"
            }
          >
            {framed && messages.length === 0 && !pending ? (
              <div className="flex flex-col items-center gap-3 pt-[8vh] pb-4 text-center">
                <Image
                  src="/brand/logo-small-v4.webp"
                  alt=""
                  width={160}
                  height={151}
                  className="brand-art h-16 w-auto"
                />
                <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
                  {heading ?? t.greeting}
                </h1>
                {intro ? <p className="max-w-xl text-body">{intro}</p> : null}
                <p className="max-w-xl text-sm text-muted">{t.greeting}</p>
                {nudge ? (
                  <a
                    href="/patient/intelligence#profile"
                    className="mt-2 flex max-w-xl flex-col items-start gap-1 rounded-2xl border border-brand/30 bg-tint/40 px-4 py-3 text-left hover:border-brand"
                  >
                    <span className="font-semibold text-ink">
                      👤 {nudge.title}
                    </span>
                    <span className="text-sm text-body">{nudge.text}</span>
                    <span className="text-sm font-semibold text-brand">
                      {nudge.button} →
                    </span>
                  </a>
                ) : null}
              </div>
            ) : (
              <div className="flex items-end gap-2.5">
                <Image
                  src="/brand/logo-small-v4.webp"
                  alt=""
                  width={160}
                  height={151}
                  className="h-9 w-auto shrink-0"
                />
                <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-soft px-4 py-3 text-[0.95rem] leading-relaxed text-ink">
                  {t.greeting}
                </div>
              </div>
            )}

            {messages.map((m) => {
              if (m.author === "patient") {
                const clipped = m.body.startsWith("📎")
                  ? m.body.split("\n")[0]
                  : null;
                const afterClip = clipped
                  ? m.body.slice(clipped.length).replace(/^\n/, "")
                  : m.body;
                const { point: pointed, rest } = splitPointed(afterClip);
                // The fixed danger-word check, apart from the AI: the card shows the moment the message is sent.
                const danger = detectDanger(m.body);
                return (
                  <Fragment key={m.id}>
                    <div className="flex justify-end">
                      <div
                        lang={langOfText(m.body) ?? undefined}
                        className="flex max-w-[85%] flex-col gap-2 rounded-2xl rounded-br-sm bg-brand px-4 py-3 text-[0.95rem] leading-relaxed text-on-brand"
                      >
                        <span className="sr-only">{t.you}: </span>
                        {clipped ? (
                          <span className="self-start rounded-full bg-on-brand/15 px-3 py-1 text-sm font-semibold">
                            {clipped}
                          </span>
                        ) : null}
                        {pointed ? (
                          <span className="self-start rounded-full bg-on-brand/15 px-3 py-1 text-sm font-semibold">
                            📍 {pointed}
                          </span>
                        ) : null}
                        {rest ? (
                          <p className="whitespace-pre-wrap">{rest}</p>
                        ) : null}
                      </div>
                    </div>
                    {danger && !safe.includes(m.id) ? (
                      <EmergencyCard
                        kind={danger}
                        onSafe={() => setSafe((s) => [...s, m.id])}
                        t={t.danger}
                      />
                    ) : null}
                  </Fragment>
                );
              }
              const carded = extractCard(m.body);
              const traced = extractTrace(carded.text);
              const verified = extractChecked(traced.text);
              const cited = extractSources(verified.text);
              const tagged = extractBodyTag(cited.text);
              const opts = extractOptions(tagged.text);
              const reply = { text: opts.text, organ: tagged.organ };
              const isLatest =
                m.id === messages[messages.length - 1]?.id && !pending;
              // A Bangla reply gets Bangla words under it, as its Confidence Compass already does.
              const rLang = langOfText(reply.text) ?? lang;
              const r = replyLabels?.[rLang] ?? t;
              return (
                <div key={m.id} className="flex items-start gap-2.5">
                  <Image
                    src="/brand/logo-small-v4.webp"
                    alt=""
                    width={160}
                    height={151}
                    className="mt-1 h-9 w-auto shrink-0"
                  />
                  <div className="flex max-w-[85%] flex-col">
                    <div
                      lang={langOfText(reply.text) ?? undefined}
                      className="rounded-2xl rounded-tl-sm border border-line bg-surface px-4 py-3 text-[0.95rem] leading-relaxed text-ink"
                    >
                      <span className="sr-only">{t.biluna}: </span>
                      <ReplyText body={reply.text} />
                      {carded.card && tAssistant ? (
                        <ChatCard
                          card={carded.card}
                          t={tAssistant}
                          lang={lang}
                          live={!lab && fresh.includes(m.id)}
                        />
                      ) : null}
                      {cited.ids.length ? (
                        <SourceList
                          ids={cited.ids}
                          checked={verified.ids}
                          lang={rLang}
                          title={r.sources}
                          note={r.sourcesNote}
                          checkedText={r.sourcesChecked}
                          updatedText={r.sourcesUpdated}
                        />
                      ) : null}
                      {opts.options.length && isLatest ? (
                        <div
                          className="mt-1 flex flex-wrap gap-2"
                          role="group"
                          aria-label={t.tapAnswer}
                        >
                          {opts.options.map((o) => (
                            <button
                              key={o}
                              type="button"
                              onClick={() => send(o)}
                              className="min-h-11 rounded-full border border-brand bg-surface px-4 text-sm font-semibold text-brand hover:bg-soft"
                            >
                              {o}
                            </button>
                          ))}
                        </div>
                      ) : null}
                      {reply.organ ? (
                        <BodyCard
                          organ={reply.organ}
                          open={open3d === m.id}
                          onToggle={() =>
                            setOpen3d((o) => (o === m.id ? null : m.id))
                          }
                          lang={lang}
                          t={t.body}
                        />
                      ) : null}
                      {showsHow(
                        traced.trace,
                        reply.text
                          .split("\n")
                          .some((l) => splitConfidence(l.trim()) !== null),
                      ) ? (
                        <HowPanel trace={traced.trace} t={r.how} lang={rLang} />
                      ) : null}
                    </div>
                    {rx && rxFiles[m.id] ? (
                      <RxFromChat
                        file={rxFiles[m.id]}
                        t={rx}
                        lab={Boolean(lab)}
                      />
                    ) : null}
                    {lab ? null : (
                      <FeedbackButtons
                        messageId={m.id}
                        initial={feedback[m.id]}
                        t={t}
                      />
                    )}
                  </div>
                </div>
              );
            })}

            {(() => {
              const last = messages[messages.length - 1];
              if (
                pending ||
                messages.length < 2 ||
                last?.author !== "biluna" ||
                last.id.startsWith("local-")
              )
                return null;
              // No "are you happy" check right after an emergency or self-harm message, and none under a greeting
              // or a follow-up question: only a real answer (it ends with the confidence line) is asked about.
              const asked = [...messages]
                .reverse()
                .find((m) => m.author === "patient");
              if (asked && detectDanger(asked.body)) return null;
              if (
                !last.body.includes(CONFIDENCE_PREFIX.en) &&
                !last.body.includes(CONFIDENCE_PREFIX.bn)
              )
                return null;
              if (cared === last.id) {
                return (
                  <p className="self-start rounded-2xl rounded-tl-sm bg-soft px-4 py-3 text-sm text-ink">
                    💙 {t.care.thanks}
                  </p>
                );
              }
              return (
                <div className="flex flex-wrap items-center gap-2 self-start">
                  <span className="text-sm text-body">{t.care.question}</span>
                  <button
                    type="button"
                    onClick={() => setCared(last.id)}
                    className="min-h-11 rounded-full border border-brand px-3 text-sm font-semibold text-brand hover:bg-soft"
                  >
                    {t.care.satisfied}
                  </button>
                  <button
                    type="button"
                    onClick={() => send(t.care.moreMsg)}
                    className="min-h-11 rounded-full border border-line px-3 text-sm font-semibold text-ink hover:bg-soft"
                  >
                    {t.care.more}
                  </button>
                </div>
              );
            })()}
            {pending ? (
              <div className="flex items-end gap-2.5" role="status">
                <Image
                  src="/brand/logo-small-v4.webp"
                  alt=""
                  width={160}
                  height={151}
                  className="h-9 w-auto shrink-0"
                />
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm bg-soft px-4 py-4">
                  <span className="sr-only">{t.sending}</span>
                  {[0, 150, 300].map((d) => (
                    <span
                      key={d}
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-cyan motion-safe:animate-bounce"
                      style={{ animationDelay: `${d}ms` }}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm font-semibold text-warn"
              >
                {t.errors[error]}
              </p>
            ) : null}
            <div ref={endRef} />
          </div>
        </div>

        <form
          onSubmit={onSubmit}
          className={
            framed
              ? "mx-auto flex w-full max-w-3xl flex-col gap-2 px-3 pt-1 pb-3 sm:px-5"
              : "flex flex-col gap-2 border-t border-line p-3 sm:p-4"
          }
        >
          {/* Shown once something is saved: a saved reply means the patient's message was saved too. */}
          {!lab &&
          conversationId &&
          open3d !== "summary" &&
          messages.some((m) => !m.id.startsWith("local-")) ? (
            <button
              type="button"
              onClick={() => setOpen3d("summary")}
              className="flex min-h-11 items-center justify-center gap-2 self-start rounded-full border border-brand bg-surface px-4 text-sm font-semibold text-brand hover:bg-soft"
            >
              <Icon name="share" className="h-4 w-4" />
              📋 {tSummary.button}
              {prep?.thread?.messages.some((m) => m.sender === "doctor") ? (
                <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-on-brand">
                  🩺 {tReview.badge}
                </span>
              ) : null}
            </button>
          ) : null}
          {open3d === "picker" && !framed ? (
            <BodyPicker
              point={point}
              onPoint={(p) =>
                setPoint((prev) => ({ ...p, pain: prev?.pain ?? null }))
              }
              onPain={(n) =>
                setPoint((prev) => (prev ? { ...prev, pain: n } : prev))
              }
              onAsk={() => send(text)}
              pending={pending}
              onClose={() => setOpen3d(null)}
              lang={lang}
              t={t.body}
            />
          ) : null}
          {open3d === "attach" ? (
            <AttachPanel
              busy={preparing || pending}
              onFile={(f) => attach(f, f.name, false)}
              onSample={
                !isDemo
                  ? undefined
                  : async (path, name) => {
                      try {
                        const res = await fetch(path);
                        // A sample waits in the box like a chosen file, so it can be sent as it is or translated.
                        await attach(await res.blob(), name, false);
                      } catch {
                        setError("error");
                      }
                    }
              }
              onClose={() => setOpen3d(null)}
              t={t.attach}
            />
          ) : null}
          {openDanger ? (
            // While an emergency card is open, the call button also stays here by the message box, so it
            // cannot scroll out of sight when BiLuna's reply arrives.
            <a
              href="tel:999"
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-danger px-4 text-base font-bold text-surface hover:opacity-90"
            >
              📞 {t.danger.call999}
            </a>
          ) : null}
          {point ? (
            <PointChip
              point={point}
              onClear={() => setPoint(null)}
              lang={lang}
              t={t.body}
            />
          ) : null}
          {preparing ? (
            <p className="text-sm text-muted">{t.attach.preparing}</p>
          ) : null}
          {file ? (
            <div className="flex items-center gap-2 self-start rounded-full border border-tint bg-soft py-1 pr-1 pl-3 text-sm font-semibold text-ink">
              <span>{attachmentLine(file.name)}</span>
              <button
                type="button"
                onClick={() => setFile(null)}
                aria-label={t.attach.remove}
                className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface"
              >
                ✕
              </button>
            </div>
          ) : null}
          {file && !pending ? (
            // Translating a document is one task in three steps for BiLuna: read it, translate it line by line,
            // then explain it in plain words, all in one answer.
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label={t.attach.translate}
            >
              <span className="text-xs font-semibold text-muted">
                {t.attach.translate}
              </span>
              {[t.attach.translateBn, t.attach.translateEn].map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => send(label, file)}
                  className="min-h-10 rounded-full border border-brand px-3 text-sm font-semibold text-brand hover:bg-soft"
                >
                  🔤 {label}
                </button>
              ))}
            </div>
          ) : null}
          {framed ? (
            <div className="relative flex flex-col rounded-3xl border border-field bg-surface shadow-sm focus-within:border-brand">
              <label htmlFor="health-input" className="sr-only">
                {t.placeholder}
              </label>
              <textarea
                ref={inputRef}
                id="health-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onKeyDown}
                rows={Math.min(6, Math.max(1, text.split("\n").length))}
                maxLength={2000}
                placeholder={t.placeholder}
                className="max-h-48 min-h-12 resize-none bg-transparent px-4 pt-3.5 pb-1 text-[0.95rem] text-ink placeholder:text-muted focus:outline-none"
              />
              <div className="flex items-center gap-1 px-2 pb-2">
                <button
                  type="button"
                  onClick={() => setPlusOpen((o) => !o)}
                  aria-expanded={plusOpen}
                  aria-label={t.attach.button}
                  title={t.attach.button}
                  className={`flex h-10 w-10 items-center justify-center rounded-full ${plusOpen ? "bg-tint text-brand" : "text-body hover:bg-soft hover:text-brand"}`}
                >
                  <Icon name="plus" className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => ui.setBodyOpen(!ui.bodyOpen)}
                  aria-pressed={ui.bodyOpen}
                  aria-label={t.body.button}
                  title={t.body.button}
                  className={`flex h-10 w-10 items-center justify-center rounded-full ${ui.bodyOpen ? "bg-tint text-brand" : "text-body hover:bg-soft hover:text-brand"}`}
                >
                  <Icon name="skullSearch" className="h-5 w-5" />
                </button>
                <button
                  type="submit"
                  disabled={
                    pending || preparing || (!text.trim() && !point && !file)
                  }
                  aria-label={t.send}
                  className="ml-auto flex h-10 w-10 items-center justify-center rounded-full bg-brand text-on-brand hover:bg-aqua disabled:opacity-40"
                >
                  <Icon name="send" className="h-5 w-5" />
                </button>
              </div>
              {plusOpen ? (
                <div
                  role="menu"
                  className="absolute bottom-14 left-2 z-20 flex w-72 flex-col rounded-2xl border border-line bg-surface p-1.5 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPlusOpen(false);
                      setOpen3d("attach");
                    }}
                    className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink hover:bg-soft"
                  >
                    <Icon name="clip" className="h-5 w-5 text-brand" />
                    {t.attach.button}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPlusOpen(false);
                      ui.setBodyOpen(true);
                    }}
                    className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink hover:bg-soft"
                  >
                    <Icon name="skullSearch" className="h-5 w-5 text-brand" />
                    {t.body.button}
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() =>
                  setOpen3d((o) => (o === "picker" ? null : "picker"))
                }
                aria-pressed={open3d === "picker"}
                aria-label={t.body.button}
                title={t.body.button}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${open3d === "picker" ? "border-brand bg-brand text-on-brand" : "border-field text-brand hover:bg-soft"}`}
              >
                <Icon name="body" className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setOpen3d((o) => (o === "attach" ? null : "attach"))
                }
                aria-pressed={open3d === "attach"}
                aria-label={t.attach.button}
                title={t.attach.button}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${open3d === "attach" ? "border-brand bg-brand text-on-brand" : "border-field text-brand hover:bg-soft"}`}
              >
                <Icon name="clip" className="h-6 w-6" />
              </button>
              <label htmlFor="health-input" className="sr-only">
                {t.placeholder}
              </label>
              <textarea
                ref={inputRef}
                id="health-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onKeyDown}
                rows={2}
                maxLength={2000}
                placeholder={t.placeholder}
                className="min-h-12 min-w-0 flex-1 resize-none rounded-xl border border-field bg-surface px-4 py-3 text-[0.95rem] text-ink placeholder:text-muted"
              />
              <button
                type="submit"
                disabled={
                  pending || preparing || (!text.trim() && !point && !file)
                }
                aria-label={t.send}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-on-brand hover:bg-aqua disabled:opacity-50"
              >
                <Icon name="send" className="h-5 w-5" />
              </button>
            </div>
          )}
          <p className="text-xs text-muted">
            {isDemo ? t.fictional : t.notDoctor}{" "}
            <span className="hidden pointer-fine:inline">· {t.enterHint}</span>
          </p>
          <p className="text-sm text-danger">{emergency}</p>
        </form>
        {conversationId && open3d === "summary" ? (
          <Sheet labelledBy="prep-title" onClose={() => setOpen3d(null)}>
            <SummaryPanel
              conversationId={conversationId}
              initial={prep}
              onChange={setPrep}
              doctors={doctors}
              lang={lang}
              onClose={() => closeSheet(() => setOpen3d(null))}
              t={tSummary}
              tThread={tThread}
              tDanger={t.danger}
              tSpecialties={tSpecialties}
            />
          </Sheet>
        ) : null}
      </section>
      {sidePicker ? (
        <aside
          className="fixed inset-0 z-40 overflow-y-auto bg-surface p-3 md:static md:z-auto md:w-[28rem] md:shrink-0 md:border-l md:border-line"
          aria-label={t.body.button}
        >
          <BodyPicker
            point={point}
            onPoint={(p) =>
              setPoint((prev) => ({ ...p, pain: prev?.pain ?? null }))
            }
            onPain={(n) =>
              setPoint((prev) => (prev ? { ...prev, pain: n } : prev))
            }
            onAsk={() => {
              send(text);
              if (!window.matchMedia("(min-width: 768px)").matches)
                ui.setBodyOpen(false);
            }}
            pending={pending}
            onClose={() => ui.setBodyOpen(false)}
            lang={lang}
            t={t.body}
          />
        </aside>
      ) : null}
    </div>
  );
}
