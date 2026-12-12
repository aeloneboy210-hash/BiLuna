"use client";

import { useContext, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { AiFail, CheckResult, LessonResult } from "@/lib/academy/core";
import type { Level } from "@/lib/academy/logic";
import type { Lang } from "@/lib/i18n/lang";
import {
  AiTag,
  card,
  chip,
  Failure,
  Sources,
  type DangerT,
  type T,
} from "./common";
import {
  AcademyHandlersContext,
  fieldClass,
  primarySmall,
  secondarySmall,
} from "./handlers";

type Ok = Extract<LessonResult, { ok: true }>;
type Checked = Extract<CheckResult, { ok: true }>;

const VERDICT_CLASS = {
  right: "border-ok/40 bg-ok/10",
  partly: "border-warn/50 bg-warn/10",
  notYet: "border-line bg-ground",
} as const;

/** Learning assistant: a concept step by step, a simple and an exact version, then a question to think about first. */
export function Learn({
  t,
  danger,
  lang,
  level,
}: {
  t: T;
  danger: DangerT;
  lang: Lang;
  level: Level;
}) {
  const h = useContext(AcademyHandlersContext);
  const l = t.learn;
  const [concept, setConcept] = useState("");
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<AiFail | null>(null);
  const [lesson, setLesson] = useState<Ok | null>(null);
  const [precise, setPrecise] = useState(false);
  const [hint, setHint] = useState(false);
  const [attempt, setAttempt] = useState("");
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [checkFail, setCheckFail] = useState<AiFail | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);

  const teach = async (what: string) => {
    if (busy) return;
    setBusy(true);
    setFail(null);
    const r = await h
      .lesson(what, level, lang)
      .catch(() => ({ ok: false, error: "error" }) as AiFail);
    setBusy(false);
    if (r.ok) {
      setLesson(r);
      setConcept(what);
      setPrecise(false);
      setHint(false);
      setAttempt("");
      setChecked(null);
      setCheckFail(null);
      setShowAnswer(false);
      document
        .getElementById("learn-result")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else setFail(r);
  };

  const x = lesson?.lesson;
  return (
    <section aria-labelledby="learn-title" className={card}>
      <div className="flex flex-col gap-1">
        <h2 id="learn-title" className="text-xl font-bold">
          {l.title}
        </h2>
        <p className="text-sm text-body">{l.intro}</p>
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void teach(concept);
        }}
      >
        <label className="sr-only" htmlFor="learn-concept">
          {l.label}
        </label>
        <input
          id="learn-concept"
          className={fieldClass}
          value={concept}
          maxLength={200}
          placeholder={l.placeholder}
          onChange={(e) => setConcept(e.target.value)}
        />
        <button
          type="submit"
          className={`${primarySmall} shrink-0`}
          disabled={busy}
        >
          <Icon name="book" className="h-4 w-4" />
          {busy ? t.working : l.go}
        </button>
      </form>
      <Failure t={t} danger={danger} fail={fail} />

      {lesson && x ? (
        <div id="learn-result" className="flex scroll-mt-24 flex-col gap-4">
          <h3 className="text-2xl font-bold">{x.title || concept}</h3>
          <AiTag t={t} />
          <div className="flex flex-col gap-2">
            <h4 className="font-bold">{l.steps}</h4>
            <ol className="flex flex-col gap-2">
              {x.steps.map((s, i) => (
                <li
                  key={i}
                  className="flex gap-3 rounded-xl border border-line bg-surface p-3"
                >
                  <span className="font-display text-lg font-bold text-brand">
                    {(i + 1).toLocaleString(lang === "bn" ? "bn-BD" : "en-GB")}
                  </span>
                  <div className="flex flex-col gap-1">
                    {s.heading ? (
                      <span className="font-semibold text-ink">
                        {s.heading}
                      </span>
                    ) : null}
                    <p className="text-sm leading-relaxed text-body">
                      {s.text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          {x.simple || x.precise ? (
            <div className="flex flex-col gap-2 rounded-xl border border-line bg-ground p-3">
              <div role="group" className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={!precise}
                  className={!precise ? primarySmall : secondarySmall}
                  onClick={() => setPrecise(false)}
                >
                  {l.version.simple}
                </button>
                <button
                  type="button"
                  aria-pressed={precise}
                  className={precise ? primarySmall : secondarySmall}
                  onClick={() => setPrecise(true)}
                >
                  {l.version.precise}
                </button>
              </div>
              <p className="leading-relaxed text-ink">
                {precise ? x.precise || x.simple : x.simple || x.precise}
              </p>
              <p className="text-xs text-body">{l.versionNote}</p>
            </div>
          ) : null}
          {x.example ? (
            <div className="flex flex-col gap-1">
              <h4 className="font-bold">{l.example}</h4>
              <p className="text-sm leading-relaxed text-body">{x.example}</p>
            </div>
          ) : null}
          {x.check ? (
            <div className="flex flex-col gap-3 rounded-2xl border-2 border-brand/40 p-4">
              <h4 className="font-bold">{l.tryTitle}</h4>
              <p className="text-xs text-body">{l.tryIntro}</p>
              <p className="font-semibold text-ink">{x.check.question}</p>
              {x.check.hint ? (
                hint ? (
                  <p className="text-sm text-body">💡 {x.check.hint}</p>
                ) : (
                  <button
                    type="button"
                    className={`${secondarySmall} self-start`}
                    onClick={() => setHint(true)}
                  >
                    {l.hint}
                  </button>
                )
              ) : null}
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                {l.yourAnswer}
                <textarea
                  className={`${fieldClass} min-h-24 py-2.5`}
                  value={attempt}
                  maxLength={1500}
                  onChange={(e) => setAttempt(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={primarySmall}
                  disabled={checking || attempt.trim().length < 2}
                  onClick={async () => {
                    if (!x.check) return;
                    setChecking(true);
                    setCheckFail(null);
                    const r = await h
                      .check(
                        x.title || concept,
                        x.check.question,
                        x.check.answer,
                        attempt,
                        lang,
                      )
                      .catch(() => ({ ok: false, error: "error" }) as AiFail);
                    setChecking(false);
                    if (r.ok) setChecked(r);
                    else setCheckFail(r);
                  }}
                >
                  {checking ? t.working : l.check}
                </button>
                <button
                  type="button"
                  className={secondarySmall}
                  onClick={() => setShowAnswer(true)}
                  disabled={showAnswer}
                >
                  {l.showAnswer}
                </button>
              </div>
              <Failure t={t} danger={danger} fail={checkFail} />
              {checked ? (
                <div
                  className={`flex flex-col gap-1 rounded-xl border p-3 ${VERDICT_CLASS[checked.check.verdict]}`}
                >
                  <span className="font-bold text-ink">
                    {l.verdict[checked.check.verdict]}
                  </span>
                  <p className="text-sm text-body">{checked.check.feedback}</p>
                </div>
              ) : null}
              {showAnswer ? (
                <p className="rounded-xl bg-soft p-3 text-sm text-ink">
                  {x.check.answer}
                </p>
              ) : null}
            </div>
          ) : null}
          {x.mistakes.length ? (
            <div className="flex flex-col gap-1">
              <h4 className="font-bold">{l.mistakes}</h4>
              <ul className="list-disc pl-5 text-sm text-body">
                {x.mistakes.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {x.related.length ? (
            <div className="flex flex-col gap-2">
              <h4 className="font-bold">{l.related}</h4>
              <div className="flex flex-wrap gap-2">
                {x.related.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={chip}
                    disabled={busy}
                    onClick={() => void teach(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <Sources t={t} pages={lesson.sources} title={l.readMore} />
          <p className="rounded-xl border border-line bg-ground p-3 text-sm text-ink">
            {l.honest}
          </p>
          <p className="text-xs text-body">{t.health}</p>
        </div>
      ) : null}
    </section>
  );
}
