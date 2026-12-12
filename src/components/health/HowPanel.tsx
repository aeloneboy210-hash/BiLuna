import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Step, StepId } from "@/lib/health/trace";
import { localDigits, type Lang } from "@/lib/i18n/lang";

type T = Dictionary["health"]["how"];

const ICON: Record<StepId, string> = {
  emergency: "🚨",
  language: "🌐",
  knowledge: "📚",
  profile: "👤",
  file: "📎",
  translate: "🔤",
  body: "🧍",
  simple: "Aa",
  reply: "🤖",
  safety: "🛡️",
  conflicts: "⚖️",
  sources: "✔",
};

const fill = (text: string, values: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? "");

/** One step in plain words. */
function describe(step: Step, t: T): string {
  const d = step.detail ?? "";
  switch (step.id) {
    case "emergency":
      return d === "clear" ? t.emergencyClear : t.emergencyFound;
    case "language": {
      const name = d.startsWith("bn") ? t.languageBn : t.languageEn;
      return d.includes("switched") ? `${name}, ${t.languageSwitched}` : name;
    }
    case "knowledge":
      return fill(t.knowledgeRead, { n: d || "0" });
    case "profile":
      return t.profileUsed;
    case "file":
      return t.fileRead;
    case "translate":
      return fill(t.translateInto, {
        lang: d === "bn" ? t.languageBn : t.languageEn,
      });
    case "body":
      return t.bodyShown;
    case "simple":
      return t.simpleOn;
    case "reply":
      return t.replyOne;
    case "safety":
      return d === "rewritten" ? t.safetyRewritten : t.safetyPassed;
    case "conflicts":
      return d.startsWith("removed")
        ? t.conflictsRemoved
        : d.startsWith("fixed")
          ? t.conflictsFixed
          : t.conflictsNone;
    case "sources": {
      const [n, m] = d.split("/");
      return fill(t.sourcesMatch, { n: n || "0", m: m || "0" });
    }
  }
}

/**
 * "How BiLuna answered": the coordinator's record of which parts of BiLuna took part in this answer and
 * what each one did, from the emergency check to the source check. Closed until tapped.
 */
export function HowPanel({
  trace,
  t,
  lang,
}: {
  trace: Step[];
  t: T;
  lang: Lang;
}) {
  if (!trace.length) return null;
  return (
    <details className="group mt-2 border-t border-line pt-2">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
        <span aria-hidden>🧭</span>
        {t.title}
        <span aria-hidden className="transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      <ol className="mt-1 flex flex-col gap-1">
        {trace.map((step, i) => (
          <li
            key={`${step.id}-${i}`}
            className="flex items-start gap-2 text-xs text-body"
          >
            <span aria-hidden className="w-5 shrink-0 text-center">
              {ICON[step.id]}
            </span>
            <span>
              <span className="font-semibold text-ink">{t[step.id]}</span>:{" "}
              {localDigits(describe(step, t), lang)}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
