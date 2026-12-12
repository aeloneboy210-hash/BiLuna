"use client";

import { useContext, useState } from "react";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import { splitDesk, type DeskQuestion } from "@/lib/pharmacy/logic";
import { PharmacyHandlersContext, secondarySmall } from "./handlers";
import { ReplyBox, Thread } from "./Thread";

type T = Dictionary["pharmacy"]["desk"];

/** An approved pharmacist's desk: waiting questions (no patient details), and the ones they took. */
export function PharmacistDesk({
  t,
  tag,
  replyErrors,
  danger,
  lang,
  initial,
}: {
  t: T;
  replyErrors: Dictionary["pharmacy"]["ask"]["replyErrors"];
  /** "A pharmacist's advice, not a doctor's prescription" */
  tag: string;
  danger: Dictionary["health"]["danger"];
  lang: Lang;
  initial: DeskQuestion[];
}) {
  const h = useContext(PharmacyHandlersContext);
  const [list, setList] = useState(initial);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { waiting, mineOpen, mineClosed } = splitDesk(list);
  const labels = {
    you: t.you,
    other: t.patient,
    pharmacistTag: tag,
    listTitle: t.listTitle,
    asked: t.asked,
  };

  const card = (q: DeskQuestion, canReply: boolean) => (
    <li
      key={q.id}
      className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
    >
      <p className="text-xs font-semibold text-muted">
        {t.patient} · {t.wrote[q.lang]}
      </p>
      <Thread
        question={q.question}
        askedAt={q.createdAt}
        medicines={q.medicines}
        messages={q.messages}
        side="pharmacist"
        lang={lang}
        labels={labels}
        danger={danger}
      />
      {canReply ? (
        <>
          {q.status === "waiting" ? (
            <p className="text-xs text-muted">{t.takeHint}</p>
          ) : null}
          <ReplyBox
            label={t.reply}
            button={t.replyButton}
            sending={t.replying}
            checkDanger={false}
            danger={danger}
            onSend={async (body) => {
              setError(null);
              const result = await h.deskReply(q.id, body);
              if (result.ok) setList(result.list);
              else setError({ id: q.id, text: replyErrors[result.error] });
              return result.ok;
            }}
          />
          {q.status === "open" ? (
            <button
              type="button"
              onClick={async () => {
                if (!window.confirm(t.closeConfirm)) return;
                setError(null);
                const next = await h.deskClose(q.id);
                if (next) setList(next);
                else setError({ id: q.id, text: t.actionFailed });
              }}
              className={`${secondarySmall} self-start`}
            >
              {t.close}
            </button>
          ) : null}
        </>
      ) : null}
      {error?.id === q.id ? (
        <p className="text-sm font-semibold text-danger">{error.text}</p>
      ) : null}
    </li>
  );

  const group = (title: string, items: DeskQuestion[], canReply: boolean) => (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">
        {title}{" "}
        <span className="text-muted">
          ({items.length.toLocaleString(lang === "bn" ? "bn-BD" : "en-US")})
        </span>
      </h2>
      {items.length ? (
        <ul className="flex flex-col gap-4">
          {items.map((q) => card(q, canReply))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{t.none}</p>
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm font-semibold text-ink">
          {t.rules}
        </p>
        <button
          type="button"
          disabled={refreshing}
          onClick={async () => {
            setRefreshing(true);
            try {
              setList(await h.refreshDesk());
            } catch {
              setError({ id: "", text: t.actionFailed });
            }
            setRefreshing(false);
          }}
          className={secondarySmall}
        >
          {refreshing ? t.refreshing : t.refresh}
        </button>
      </div>
      {error?.id === "" ? (
        <p className="text-sm font-semibold text-danger">{error.text}</p>
      ) : null}
      {group(t.mine, mineOpen, true)}
      {group(t.waitingList, waiting, true)}
      {mineClosed.length ? group(t.closedMine, mineClosed, false) : null}
    </div>
  );
}
