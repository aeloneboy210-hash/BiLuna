"use client";

import { useContext, useState } from "react";
import { EmergencyCard } from "@/components/health/EmergencyCard";
import { Icon } from "@/components/ui/Icon";
import { detectDanger } from "@/lib/health/danger";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import {
  cleanQuestion,
  QUESTION_MAX,
  type AskError,
  type MyQuestion,
} from "@/lib/pharmacy/logic";
import {
  fieldClass,
  PharmacyHandlersContext,
  primarySmall,
  secondarySmall,
} from "./handlers";
import { ReplyBox, Thread } from "./Thread";

type T = Dictionary["pharmacy"]["ask"];

/** The patient's side: ask, read replies, answer back, close or delete. */
export function AskPharmacist({
  t,
  danger,
  lang,
  initial,
  medicineLines,
}: {
  t: T;
  danger: Dictionary["health"]["danger"];
  lang: Lang;
  initial: MyQuestion[];
  /** The patient's current medicines as short lines, offered as an attachment. */
  medicineLines: string[];
}) {
  const h = useContext(PharmacyHandlersContext);
  const [list, setList] = useState(initial);
  const [text, setText] = useState("");
  const [attach, setAttach] = useState(medicineLines.length > 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AskError | null>(null);
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [replyErr, setReplyErr] = useState<{ id: string; text: string } | null>(
    null,
  );
  const found = detectDanger(text);

  const run = async (
    work: () => Promise<MyQuestion[] | null>,
    confirmText?: string,
  ) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setFailed(false);
    const next = await work();
    if (next) setList(next);
    else setFailed(true);
  };

  return (
    <div className="flex flex-col gap-5">
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setError(null);
          setSent(false);
          const q = cleanQuestion(text);
          if (!q) {
            setError("badQuestion");
            return;
          }
          setBusy(true);
          const result = await h.ask(
            q,
            attach && medicineLines.length ? medicineLines : null,
            lang,
          );
          setBusy(false);
          if (result.ok) {
            setList(result.list);
            setText("");
            setSent(true);
          } else setError(result.error);
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
          {t.label}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={QUESTION_MAX}
            placeholder={t.placeholder}
            className={`${fieldClass} py-2.5`}
          />
        </label>
        {found ? <EmergencyCard kind={found} t={danger} /> : null}
        {medicineLines.length ? (
          <label className="flex items-start gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={attach}
              onChange={(e) => setAttach(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-brand)]"
            />
            <span>{t.attach.replace("{n}", String(medicineLines.length))}</span>
          </label>
        ) : (
          <p className="text-xs text-muted">{t.noList}</p>
        )}
        <p className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-xs font-semibold text-ink">
          {t.note}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className={primarySmall}>
            <Icon name="send" className="h-4 w-4" />
            {busy ? t.sending : t.send}
          </button>
          <p
            aria-live="polite"
            className={`text-sm font-semibold ${error ? "text-danger" : "text-brand"}`}
          >
            {error ? t.errors[error] : sent ? t.sent : null}
          </p>
        </div>
      </form>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-ink">{t.mine}</h3>
          <button
            type="button"
            disabled={refreshing}
            onClick={async () => {
              setRefreshing(true);
              try {
                setList(await h.refreshQuestions());
              } catch {
                setFailed(true);
              }
              setRefreshing(false);
            }}
            className={secondarySmall}
          >
            {refreshing ? t.refreshing : t.refresh}
          </button>
        </div>
        {failed ? (
          <p className="text-sm font-semibold text-danger">{t.actionFailed}</p>
        ) : null}
        {list.length === 0 ? (
          <p className="text-sm text-muted">{t.none}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {list.map((q) => (
              <li
                key={q.id}
                className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      q.status === "waiting"
                        ? "bg-warn/15 text-warn"
                        : q.status === "open"
                          ? "bg-tint text-brand"
                          : "bg-ground text-muted"
                    }`}
                  >
                    {t.status[q.status]}
                  </span>
                  {q.pharmacistName ? (
                    <span className="text-xs font-semibold text-brand">
                      {t.by.replace("{name}", q.pharmacistName)}
                    </span>
                  ) : null}
                </div>
                <Thread
                  question={q.question}
                  askedAt={q.createdAt}
                  medicines={q.medicines}
                  messages={q.messages}
                  side="patient"
                  lang={lang}
                  labels={{
                    you: t.you,
                    other: q.pharmacistName ?? "",
                    pharmacistTag: t.pharmacistTag,
                    listTitle: t.listSent,
                    asked: t.asked,
                  }}
                  danger={danger}
                />
                {q.status !== "closed" ? (
                  <ReplyBox
                    label={t.reply}
                    button={t.replyButton}
                    sending={t.replying}
                    checkDanger
                    danger={danger}
                    onSend={async (body) => {
                      setFailed(false);
                      setReplyErr(null);
                      const result = await h.reply(q.id, body);
                      if (result.ok) setList(result.list);
                      else
                        setReplyErr({
                          id: q.id,
                          text: t.replyErrors[result.error],
                        });
                      return result.ok;
                    }}
                  />
                ) : null}
                {replyErr?.id === q.id ? (
                  <p className="text-sm font-semibold text-danger">
                    {replyErr.text}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  {q.status !== "closed" ? (
                    <button
                      type="button"
                      onClick={() => run(() => h.close(q.id), t.closeConfirm)}
                      className={secondarySmall}
                    >
                      {t.close}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => run(() => h.remove(q.id), t.removeConfirm)}
                    className={secondarySmall}
                  >
                    <Icon name="trash" className="h-4 w-4" />
                    {t.remove}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
