"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { EmergencyCard } from "@/components/health/EmergencyCard";
import { Icon } from "@/components/ui/Icon";
import { loadThread, sendThreadMessage } from "@/lib/consult/thread-actions";
import {
  cleanMessage,
  mergeMessages,
  MESSAGE_MAX,
  type ChatMessage,
  type MessageError,
  type Sender,
} from "@/lib/consult/thread";
import { detectDanger } from "@/lib/health/danger";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import { formatDhaka } from "@/lib/ui/dhaka-time";

type T = Dictionary["thread"];

/** How often an open conversation looks for new messages while the page is in front. */
const REFRESH_MS = 15_000;

/**
 * The doctor–patient conversation under a shared summary. Bubbles: your own on the right, theirs on the left.
 * Every doctor bubble is labelled "Doctor, not BiLuna". A patient message that matches the fixed danger list shows
 * the 999 card at once, exactly like the BiLuna chat. `lab` keeps everything on the page (preview test page only).
 */
export function ConversationThread({
  summaryId,
  doctorId,
  viewer,
  otherName,
  doctorName,
  initial,
  canWrite,
  lang,
  t,
  tDanger,
  lab = false,
}: {
  summaryId: string;
  doctorId: string;
  viewer: Sender;
  /** The person on the other side: the doctor's name for the patient, the patient's name for the doctor. */
  otherName: string;
  doctorName: string;
  initial: ChatMessage[];
  canWrite: boolean;
  lang: Lang;
  t: T;
  tDanger: Dictionary["health"]["danger"];
  lab?: boolean;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(initial);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<MessageError | null>(null);
  const [safe, setSafe] = useState<number[]>([]);
  const listRef = useRef<HTMLOListElement>(null);
  const nextLocalId = useRef(-1);

  // Keep the newest message in view as the conversation grows.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  // New messages from the other side arrive by themselves while the page is in front.
  useEffect(() => {
    if (lab) return;
    let stopped = false;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      const fresh = await loadThread({ summaryId, doctorId }).catch(() => null);
      if (!stopped && fresh) setMessages((now) => mergeMessages(now, fresh));
    };
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [lab, summaryId, doctorId]);

  async function send() {
    const text = cleanMessage(draft);
    if (!text || sending) return;
    setError(null);
    const pending: ChatMessage = {
      id: nextLocalId.current--,
      sender: viewer,
      body: text,
      at: new Date().toISOString(),
    };
    setMessages((now) => [...now, pending]);
    setDraft("");
    if (lab) return;
    setSending(true);
    const r = await sendThreadMessage({
      summaryId,
      doctorId,
      body: text,
    }).catch(() => ({ ok: false, error: "failed" }) as const);
    setSending(false);
    if (r.ok) {
      setMessages((now) =>
        mergeMessages(
          now.filter((m) => m.id !== pending.id),
          [r.message],
        ),
      );
    } else {
      // Not sent: take it back out and put the words back in the box, so nothing typed is lost.
      setMessages((now) => now.filter((m) => m.id !== pending.id));
      setDraft(text);
      setError(r.error);
    }
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  }

  const left = MESSAGE_MAX - draft.trim().length;

  return (
    <section
      aria-labelledby={`thread-${summaryId}`}
      className="flex shrink-0 flex-col overflow-hidden rounded-2xl border border-tint bg-surface"
    >
      <header className="flex items-center gap-3 border-b border-line bg-soft px-4 py-3">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-display text-sm font-bold text-on-brand"
        >
          {otherName.slice(0, 1) || "?"}
        </span>
        <div className="flex min-w-0 flex-col">
          <h3
            id={`thread-${summaryId}`}
            className="truncate text-base font-semibold text-ink"
          >
            {t.title.replace("{name}", otherName)}
          </h3>
          {canWrite && !lab ? (
            <p className="text-xs text-muted">{t.live}</p>
          ) : null}
        </div>
      </header>

      <ol
        ref={listRef}
        aria-live="polite"
        className="flex max-h-[26rem] min-h-40 flex-col gap-3 overflow-y-auto px-3 py-4 sm:px-4"
      >
        {messages.length === 0 ? (
          <li className="m-auto max-w-xs text-center text-sm text-muted">
            {viewer === "doctor" ? t.emptyDoctor : t.empty}
          </li>
        ) : null}
        {messages.map((m) => {
          const mine = m.sender === viewer;
          const danger =
            m.sender === "patient" &&
            viewer === "patient" &&
            !safe.includes(m.id)
              ? detectDanger(m.body)
              : null;
          return (
            <li
              key={m.id}
              className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[0.95rem] leading-relaxed whitespace-pre-wrap ${
                  mine
                    ? "rounded-br-md bg-brand text-on-brand"
                    : "rounded-bl-md border border-line bg-ground text-ink"
                } ${m.id < 0 ? "opacity-70" : ""}`}
              >
                {m.body}
              </div>
              <p className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-muted">
                {m.sender === "doctor" ? (
                  <>
                    <Icon
                      name="stethoscope"
                      className="h-3.5 w-3.5 text-brand"
                    />
                    <span className="font-semibold text-brand">
                      {mine ? t.you : doctorName}
                    </span>
                    <span>· {t.doctorTag}</span>
                  </>
                ) : (
                  <span className="font-semibold">
                    {mine ? t.you : otherName}
                  </span>
                )}
                <span>
                  · {m.id < 0 && !lab ? t.sending : formatDhaka(m.at, lang)}
                </span>
              </p>
              {danger ? (
                <div className="w-full">
                  <EmergencyCard
                    kind={danger}
                    onSafe={() => setSafe((s) => [...s, m.id])}
                    t={tDanger}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      {canWrite ? (
        <div className="flex flex-col gap-2 border-t border-line p-3">
          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-sm font-semibold text-warn"
            >
              {t.errors[error]}
            </p>
          ) : null}
          <div className="flex items-end gap-2">
            <label htmlFor={`msg-${summaryId}`} className="sr-only">
              {viewer === "doctor" ? t.placeholderDoctor : t.placeholder}
            </label>
            <textarea
              id={`msg-${summaryId}`}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKey}
              rows={2}
              maxLength={MESSAGE_MAX + 50}
              placeholder={
                viewer === "doctor" ? t.placeholderDoctor : t.placeholder
              }
              className="min-h-12 flex-1 resize-none rounded-2xl border border-field bg-surface px-4 py-2.5 text-[0.95rem] text-ink focus:border-brand focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void send()}
              disabled={sending || !cleanMessage(draft)}
              aria-label={t.send}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand hover:bg-aqua disabled:opacity-50"
            >
              <Icon name="send" className="h-5 w-5" />
            </button>
          </div>
          <p className="flex flex-wrap justify-between gap-2 px-1 text-xs text-muted">
            <span className="hidden pointer-fine:inline">{t.enterHint}</span>
            {left < 200 ? (
              <span className={left < 0 ? "font-semibold text-warn" : ""}>
                {t.countLeft.replace("{n}", String(left))}
              </span>
            ) : null}
          </p>
          {viewer === "doctor" ? (
            <p className="px-1 text-xs text-muted">
              {t.patientSees.replace("{name}", doctorName)}
            </p>
          ) : null}
        </div>
      ) : viewer === "patient" ? (
        <p className="border-t border-line bg-soft px-4 py-3 text-sm text-body">
          {t.stopped.replace("{name}", otherName)}
        </p>
      ) : null}
    </section>
  );
}
