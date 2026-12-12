"use client";

import { useState } from "react";
import { EmergencyCard } from "@/components/health/EmergencyCard";
import { Icon } from "@/components/ui/Icon";
import { detectDanger } from "@/lib/health/danger";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import type { Message } from "@/lib/pharmacy/logic";
import { formatDhaka } from "@/lib/ui/dhaka-time";
import { fieldClass, primarySmall } from "./handlers";

/**
 * A question and its replies. `side` says whose screen it is: on the patient's screen their own words are on the
 * right; on the pharmacist's, theirs are. A patient's words that match the danger list show the 999 card, on both
 * screens, whatever anyone replies.
 */
export function Thread({
  question,
  askedAt,
  medicines,
  messages,
  side,
  lang,
  labels,
  danger,
}: {
  question: string;
  askedAt: string;
  medicines: string[];
  messages: Message[];
  side: "patient" | "pharmacist";
  lang: Lang;
  labels: {
    you: string;
    other: string;
    pharmacistTag: string;
    listTitle: string;
    asked: string;
  };
  danger: Dictionary["health"]["danger"];
}) {
  const all: Message[] = [
    { fromPharmacist: false, body: question, at: askedAt },
    ...messages,
  ];
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3">
        {all.map((m, i) => {
          const mine =
            side === "pharmacist" ? m.fromPharmacist : !m.fromPharmacist;
          const found = m.fromPharmacist ? null : detectDanger(m.body);
          return (
            <li
              key={i}
              className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[0.95rem] leading-relaxed whitespace-pre-wrap break-words ${
                  mine
                    ? "rounded-br-md bg-brand text-on-brand"
                    : "rounded-bl-md border border-line bg-ground text-ink"
                }`}
              >
                {m.body}
              </div>
              <p className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-muted">
                {m.fromPharmacist ? (
                  <>
                    <Icon name="pill" className="h-3.5 w-3.5 text-brand" />
                    <span className="font-semibold text-brand">
                      {mine ? labels.you : labels.other}
                    </span>
                    <span>· {labels.pharmacistTag}</span>
                  </>
                ) : (
                  <span className="font-semibold">
                    {mine ? labels.you : labels.other}
                  </span>
                )}
                <span>
                  · {i === 0 ? `${labels.asked} ` : ""}
                  {formatDhaka(m.at, lang)}
                </span>
              </p>
              {i === 0 && medicines.length ? (
                <div
                  className={`max-w-[85%] rounded-xl border border-line bg-surface px-3 py-2 text-xs text-body ${mine ? "self-end" : "self-start"}`}
                >
                  <p className="font-semibold text-ink">{labels.listTitle}</p>
                  <ul className="mt-1 list-disc pl-4">
                    {medicines.map((line, k) => (
                      <li key={k}>{line}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {found ? (
                <div className="w-full">
                  <EmergencyCard kind={found} t={danger} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A reply box: shows the 999 card at once when the patient types a danger phrase, before anything is sent. */
export function ReplyBox({
  label,
  button,
  sending,
  onSend,
  checkDanger,
  danger,
  maxLength = 1000,
}: {
  label: string;
  button: string;
  sending: string;
  onSend: (body: string) => Promise<boolean>;
  checkDanger: boolean;
  danger: Dictionary["health"]["danger"];
  maxLength?: number;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const found = checkDanger ? detectDanger(text) : null;
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim() || busy) return;
        setBusy(true);
        const ok = await onSend(text);
        setBusy(false);
        if (ok) setText("");
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
        {label}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={maxLength}
          className={`${fieldClass} py-2.5`}
        />
      </label>
      {found ? <EmergencyCard kind={found} t={danger} /> : null}
      <button
        type="submit"
        disabled={busy || !text.trim()}
        className={`${primarySmall} self-start`}
      >
        <Icon name="send" className="h-4 w-4" />
        {busy ? sending : button}
      </button>
    </form>
  );
}
