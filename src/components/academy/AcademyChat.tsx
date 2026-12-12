"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { AiFail, ChatResult } from "@/lib/academy/core";
import {
  LEVELS,
  type ChatSource,
  type ExplorePart,
  type Level,
  type LevelChoice,
} from "@/lib/academy/logic";
import type { Item } from "@/lib/academy/workspace";
import type { Lang } from "@/lib/i18n/lang";
import {
  AiTag,
  card,
  chip,
  ExternalLink,
  Failure,
  type DangerT,
  type T,
} from "./common";
import {
  AcademyHandlersContext,
  fieldClass,
  primarySmall,
  secondarySmall,
} from "./handlers";

const KIND_CLASS = {
  established: "border-ok/40 bg-ok/10",
  theory: "border-brand/40 bg-tint",
  debated: "border-warn/50 bg-warn/10",
  speculation: "border-line bg-ground",
} as const;

type Answer = Extract<ChatResult, { ok: true }>;
type Turn = {
  id: number;
  q: string;
  level: LevelChoice;
  result: Answer | null;
  fail: AiFail | null;
  saved: "idle" | "saved" | "failed";
};

const step = (l: Level, by: -1 | 1): Level =>
  LEVELS[Math.min(2, Math.max(0, LEVELS.indexOf(l) + by))];

function SourceRefs({
  t,
  part,
  sources,
}: {
  t: T;
  part: { sources: number[] };
  sources: ChatSource[];
}) {
  return (
    <span className="text-xs text-body">
      {part.sources.length ? (
        <>
          {t.explore.fromSource}:{" "}
          {part.sources.map((n, i) => (
            <span key={n}>
              {i ? ", " : ""}
              <a
                href={sources[n - 1]?.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand hover:underline"
              >
                [{n}]
              </a>
            </span>
          ))}
        </>
      ) : (
        t.explore.noSource
      )}
    </span>
  );
}

function Kind({ t, kind }: { t: T; kind: ExplorePart["kind"] }) {
  return (
    <span className="text-xs font-bold tracking-wide uppercase">
      {t.explore.kinds[kind]}
    </span>
  );
}

function AnswerCard({
  t,
  turn,
  busy,
  onAsk,
  onSave,
}: {
  t: T;
  turn: Turn & { result: Answer };
  busy: boolean;
  onAsk: (q: string, level: LevelChoice) => void;
  onSave: () => void;
}) {
  const e = t.explore;
  const { answer: a, sources } = turn.result;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <AiTag t={t} />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-soft px-3 py-1 font-bold text-brand">
          {e.levelIs.replace("{level}", t.level[a.level])}
        </span>
        <span className="text-body">
          {turn.result.chosen ? e.levelChosen : e.levelAuto}
          {!turn.result.chosen && a.levelWhy ? ` — ${a.levelWhy}` : ""}
        </span>
      </div>

      <div
        className={`flex flex-col gap-2 rounded-xl border-2 p-4 ${KIND_CLASS[a.best.kind]}`}
      >
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-ink">
          <Icon name="shield" className="h-4 w-4 text-brand" />
          {e.best}
        </span>
        <p className="text-[1.02rem] leading-relaxed font-semibold text-ink">
          {a.best.text}
        </p>
        <Kind t={t} kind={a.best.kind} />
        {a.best.why ? (
          <p className="text-sm text-body">
            <b className="text-ink">{e.bestWhy}:</b> {a.best.why}
          </p>
        ) : null}
        <SourceRefs t={t} part={a.best} sources={sources} />
      </div>

      {a.others.length ? (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-bold">{e.others}</h4>
          <ul className="flex flex-col gap-2">
            {a.others.map((o, i) => (
              <li
                key={i}
                className={`flex flex-col gap-1.5 rounded-xl border p-3 ${KIND_CLASS[o.kind]}`}
              >
                <p className="text-sm text-ink">{o.text}</p>
                <Kind t={t} kind={o.kind} />
                {o.why ? (
                  <p className="text-sm text-body">
                    <b className="text-ink">{e.lessSupported}:</b> {o.why}
                  </p>
                ) : null}
                <SourceRefs t={t} part={o} sources={sources} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {a.parts.length ? (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-bold">{e.more}</h4>
          <ol className="flex flex-col gap-2">
            {a.parts.map((p, i) => (
              <li
                key={i}
                className={`flex flex-col gap-1.5 rounded-xl border p-3 ${KIND_CLASS[p.kind]}`}
              >
                <Kind t={t} kind={p.kind} />
                <p className="text-sm leading-relaxed text-ink">{p.text}</p>
                <SourceRefs t={t} part={p} sources={sources} />
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <div className="flex flex-col gap-2 rounded-xl border border-brand/30 bg-tint/40 p-3">
        <h4 className="text-sm font-bold text-ink">{e.sources}</h4>
        {sources.length ? (
          <ol className="flex flex-col gap-1.5 text-sm">
            {sources.map((s, i) => (
              <li key={s.url} className="flex gap-2">
                <span className="font-semibold text-muted">[{i + 1}]</span>
                <span className="min-w-0">
                  <ExternalLink href={s.url}>{s.title}</ExternalLink>
                  <span className="text-muted">
                    {" — "}
                    {s.kind === "wiki"
                      ? `${e.wikiLabel} (${s.lang === "bn" ? "বাংলা" : "English"})`
                      : [e.paperLabel, s.authors, s.venue, s.year]
                          .filter(Boolean)
                          .join(" · ")}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm font-semibold text-ink">{e.noSources}</p>
        )}
        <p className="text-xs text-body">{e.verify}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-body">{e.again}</span>
        <button
          type="button"
          className={chip}
          disabled={busy || a.level === "simple"}
          onClick={() => onAsk(turn.q, step(a.level, -1))}
        >
          {e.simpler}
        </button>
        <button
          type="button"
          className={chip}
          disabled={busy || a.level === "advanced"}
          onClick={() => onAsk(turn.q, step(a.level, 1))}
        >
          {e.deeper}
        </button>
      </div>
      {a.next.length ? (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-bold">{e.next}</h4>
          <div className="flex flex-col gap-2">
            {a.next.map((q) => (
              <button
                key={q}
                type="button"
                className={`${chip} py-2`}
                disabled={busy}
                onClick={() => onAsk(q, "auto")}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {a.related.length ? (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-bold">{e.related}</h4>
          <div className="flex flex-wrap gap-2">
            {a.related.map((r) => (
              <button
                key={r}
                type="button"
                className={chip}
                disabled={busy}
                onClick={() => onAsk(r, "auto")}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={secondarySmall}
          onClick={onSave}
          disabled={turn.saved === "saved"}
        >
          <Icon name="sparkles" className="h-4 w-4" />
          {e.save}
        </button>
        {turn.saved === "saved" ? (
          <span className="text-sm font-semibold text-ok">{e.saved}</span>
        ) : null}
        {turn.saved === "failed" ? (
          <span className="text-sm text-danger">
            {t.workspace.errors.failed}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Ask Academy: a chat that works out each question's level, recommends the best-supported answer and shows its sources. */
export function AcademyChat({
  t,
  danger,
  lang,
  onDiscoveries,
}: {
  t: T;
  danger: DangerT;
  lang: Lang;
  onDiscoveries: (items: Item[]) => void;
}) {
  const h = useContext(AcademyHandlersContext);
  const e = t.explore;
  const [text, setText] = useState("");
  const [choice, setChoice] = useState<LevelChoice>("auto");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    if (turns.length)
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [turns.length]);

  const ask = async (q: string, level: LevelChoice) => {
    const question = q.trim();
    if (busy || question.length < 2) return;
    const id = nextId.current++;
    const history = turns
      .filter((x) => x.result)
      .slice(-3)
      .map((x) => ({ q: x.q, a: (x.result as Answer).answer.best.text }));
    setTurns((list) => [
      ...list,
      { id, q: question, level, result: null, fail: null, saved: "idle" },
    ]);
    setText("");
    setBusy(true);
    const r = await h
      .chat(question, level, history, lang)
      .catch(() => ({ ok: false, error: "error" }) as AiFail);
    setBusy(false);
    setTurns((list) =>
      list.map((x) =>
        x.id === id
          ? { ...x, result: r.ok ? r : null, fail: r.ok ? null : r }
          : x,
      ),
    );
  };

  const save = async (turn: Turn) => {
    if (!turn.result) return;
    const a = turn.result.answer;
    const body = [a.best.text, ...a.parts.map((p) => p.text)].join("\n\n");
    const r = await h
      .saveDiscovery(
        turn.q,
        body,
        turn.result.sources.find((s) => s.kind === "wiki")?.url ?? null,
      )
      .catch(() => null);
    if (r?.ok) onDiscoveries(r.items);
    setTurns((list) =>
      list.map((x) =>
        x.id === turn.id ? { ...x, saved: r?.ok ? "saved" : "failed" } : x,
      ),
    );
  };

  return (
    <section aria-labelledby="ask-title" className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="ask-title" className="text-xl font-bold">
            {e.title}
          </h2>
          <p className="text-sm text-body">{e.intro}</p>
        </div>
        {turns.length ? (
          <button
            type="button"
            className={secondarySmall}
            onClick={() => setTurns([])}
            disabled={busy}
          >
            {e.newChat}
          </button>
        ) : null}
      </div>

      <div className="flex flex-col gap-4" aria-live="polite">
        {turns.length === 0 ? (
          <p className="text-sm text-muted">{e.empty}</p>
        ) : null}
        {turns.map((turn, i) => (
          <div
            key={turn.id}
            ref={i === turns.length - 1 ? endRef : undefined}
            className="flex scroll-mt-24 flex-col gap-3"
          >
            <div className="self-end rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-on-brand sm:max-w-[80%]">
              <span className="sr-only">{e.you}: </span>
              {turn.q}
              {turn.level !== "auto" ? (
                <span className="ml-2 text-xs opacity-80">
                  ({t.level[turn.level]})
                </span>
              ) : null}
            </div>
            {turn.result ? (
              <AnswerCard
                t={t}
                turn={turn as Turn & { result: Answer }}
                busy={busy}
                onAsk={(q, l) => void ask(q, l)}
                onSave={() => void save(turn)}
              />
            ) : turn.fail ? (
              <Failure t={t} danger={danger} fail={turn.fail} />
            ) : (
              <p className="inline-flex items-center gap-2 text-sm text-body">
                <Icon
                  name="sparkles"
                  className="h-4 w-4 animate-pulse text-brand"
                />
                {t.working}
              </p>
            )}
          </div>
        ))}
      </div>

      <form
        className="flex flex-col gap-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          void ask(text, choice);
        }}
      >
        <label className="sr-only" htmlFor="ask-text">
          {e.label}
        </label>
        <textarea
          id="ask-text"
          className={`${fieldClass} min-h-14 py-2.5`}
          rows={2}
          value={text}
          maxLength={500}
          placeholder={e.placeholder}
          onChange={(ev) => setText(ev.target.value)}
          onKeyDown={(ev) => {
            if (
              ev.key === "Enter" &&
              !ev.shiftKey &&
              !ev.nativeEvent.isComposing
            ) {
              ev.preventDefault();
              void ask(text, choice);
            }
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            {e.levelChoice}
            <select
              className={`${fieldClass} w-auto`}
              value={choice}
              onChange={(ev) => setChoice(ev.target.value as LevelChoice)}
            >
              <option value="auto">
                {e.auto} ({e.autoNote})
              </option>
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {t.level[l]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className={primarySmall}
            disabled={busy || text.trim().length < 2}
          >
            <Icon name="send" className="h-4 w-4" />
            {busy ? t.working : e.send}
          </button>
        </div>
      </form>
      <p className="text-xs text-body">{t.health}</p>
    </section>
  );
}
