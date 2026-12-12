"use client";

import { EmergencyCard } from "@/components/health/EmergencyCard";
import { Icon } from "@/components/ui/Icon";
import type { AiFail } from "@/lib/academy/core";
import { LEVELS, type Level } from "@/lib/academy/logic";
import type { WikiPage } from "@/lib/academy/sources";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export type T = Dictionary["academy"];
export type DangerT = Dictionary["health"]["danger"];

export const card = "glass flex flex-col gap-4 rounded-2xl p-5 sm:p-6";
export const chip =
  "inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-3.5 text-left text-sm font-semibold text-body hover:border-brand hover:text-brand disabled:opacity-60";

export function LevelPicker({
  t,
  level,
  onChange,
}: {
  t: T;
  level: Level;
  onChange: (l: Level) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="sr-only">{t.level.label}</legend>
      <span aria-hidden className="text-sm font-semibold text-body">
        {t.level.label}:
      </span>
      {LEVELS.map((l) => (
        <label
          key={l}
          className={`inline-flex min-h-10 cursor-pointer items-center rounded-full border px-3.5 text-sm font-semibold ${
            level === l
              ? "border-brand bg-brand text-on-brand"
              : "border-line bg-surface text-body hover:border-brand"
          }`}
        >
          <input
            type="radio"
            name="academy-level"
            className="sr-only"
            checked={level === l}
            onChange={() => onChange(l)}
          />
          {t.level[l]}
        </label>
      ))}
    </fieldset>
  );
}

/** What went wrong, in words; a danger match shows the emergency card instead. */
export function Failure({
  t,
  danger,
  fail,
}: {
  t: T;
  danger: DangerT;
  fail: AiFail | { ok: false; error: string } | null;
}) {
  if (!fail) return null;
  if (fail.error === "danger" && "danger" in fail)
    return <EmergencyCard kind={fail.danger} t={danger} />;
  const text =
    fail.error === "ghost"
      ? t.ghost
      : fail.error === "busy"
        ? t.busy
        : fail.error === "limit"
          ? t.limit
          : fail.error === "invalid"
            ? t.invalid
            : fail.error === "noAbstract"
              ? t.research.noAbstract
              : fail.error === "few"
                ? t.research.few
                : t.failed;
  return (
    <p
      role="alert"
      className="rounded-xl border border-line bg-ground px-4 py-3 text-sm text-ink"
    >
      {text}
    </p>
  );
}

export function AiTag({ t }: { t: T }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-brand/30 bg-tint/60 px-3.5 py-2.5">
      <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-brand uppercase">
        <Icon name="sparkles" className="h-3.5 w-3.5" />
        {t.aiLabel}
      </span>
      <span className="text-xs text-body">{t.aiNote}</span>
    </div>
  );
}

export function ExternalLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={
        className ??
        "font-semibold break-words text-brand underline-offset-2 hover:underline"
      }
    >
      {children}
    </a>
  );
}

export function Sources({
  t,
  pages,
  title,
}: {
  t: T;
  pages: WikiPage[];
  title?: string;
}) {
  if (pages.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-sm font-bold text-ink">{title ?? t.sourcesTitle}</h4>
      <ol className="flex flex-col gap-1.5 text-sm">
        {pages.map((p, i) => (
          <li key={p.url} className="flex gap-2">
            <span className="font-semibold text-muted">[{i + 1}]</span>
            <span>
              <ExternalLink href={p.url}>{p.title}</ExternalLink>
              <span className="text-muted">
                {" "}
                — {t.wiki} ({p.lang === "bn" ? "বাংলা" : "English"})
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Saves text as a file on the person's device. */
export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fill = (s: string, n: number, lang: "en" | "bn") =>
  s.replace("{n}", n.toLocaleString(lang === "bn" ? "bn-BD" : "en-GB"));
