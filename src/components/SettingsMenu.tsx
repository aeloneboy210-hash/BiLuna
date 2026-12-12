"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/ui/Icon";
import { setLang } from "@/lib/i18n/actions";
import { toggleA11y } from "@/lib/a11y/actions";
import { A11Y_KEYS, type A11yKey } from "@/lib/a11y/prefs";
import type { Lang } from "@/lib/i18n/lang";

const OPTIONS: { lang: Lang; label: string }[] = [
  { lang: "en", label: "English" },
  { lang: "bn", label: "বাংলা" },
];

/**
 * A language button that shows at once that the change is under way (a spinner, the other buttons wait),
 * because the whole page is rebuilt in the new language, which takes a moment (30 Nov tester report).
 */
function LangButton({
  lang,
  label,
  active,
}: {
  lang: Lang;
  label: string;
  active: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      lang={lang}
      aria-pressed={active}
      aria-busy={pending}
      disabled={pending}
      className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-sm font-semibold disabled:opacity-80 ${
        active ? "bg-brand text-on-brand" : "text-ink hover:bg-soft"
      }`}
    >
      {label}
      {pending ? (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : active ? (
        <span aria-hidden="true">✓</span>
      ) : null}
    </button>
  );
}

const A11Y_ICON: Record<A11yKey, string> = {
  large: "A+",
  contrast: "◐",
  calm: "〰",
  simple: "Aa",
};

/** The accessibility modes that are on, read from the classes the server put on <html>. */
function subscribeClasses(cb: () => void) {
  const watch = new MutationObserver(cb);
  watch.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => watch.disconnect();
}
const htmlClasses = () => document.documentElement.className;
const noClasses = () => "";

/**
 * The Settings button: opens a small menu where the whole site's language can be changed. BiLuna opens in
 * English; the choice is kept in a cookie. A native disclosure with plain forms, so it works before the
 * page's scripts load; once they have, it closes on a choice, a tap outside it, or Escape.
 */
export function SettingsMenu({
  current,
  t,
  account,
}: {
  current: Lang;
  t: {
    settings: string;
    language: string;
    a11y: Record<A11yKey | "title", string>;
  };
  /** Shown when signed in: a link to the account page. */
  account?: string;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      const el = menu.current;
      if (!el?.open) return;
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !el.contains(e.target as Node)
      )
        el.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  // A new language closes the menu.
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [current]);
  const classes = useSyncExternalStore(
    subscribeClasses,
    htmlClasses,
    noClasses,
  );
  return (
    <details ref={menu} className="group relative">
      <summary
        className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold text-brand hover:bg-soft [&::-webkit-details-marker]:hidden"
        aria-label={t.settings}
        title={t.settings}
      >
        <Icon name="settings" className="h-5 w-5" />
        <span className="hidden sm:inline">{t.settings}</span>
      </summary>
      <div className="glass absolute right-0 z-30 mt-2 flex w-56 flex-col gap-2 rounded-2xl p-3 shadow-lg">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">
          {t.language}
        </p>
        <div
          role="group"
          aria-label={t.language}
          className="flex flex-col gap-1"
        >
          {OPTIONS.map((option) => {
            const active = option.lang === current;
            return (
              <form key={option.lang} action={setLang.bind(null, option.lang)}>
                <LangButton
                  lang={option.lang}
                  label={option.label}
                  active={active}
                />
              </form>
            );
          })}
        </div>
        <p className="border-t border-line pt-2 text-xs font-semibold tracking-wide text-muted uppercase">
          {t.a11y.title}
        </p>
        <div
          role="group"
          aria-label={t.a11y.title}
          className="flex flex-col gap-1"
        >
          {A11Y_KEYS.map((key) => {
            const on = classes.split(" ").includes(`a11y-${key}`);
            return (
              <form key={key} action={toggleA11y.bind(null, key)}>
                <button
                  type="submit"
                  aria-pressed={on}
                  className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-semibold ${
                    on ? "bg-brand text-on-brand" : "text-ink hover:bg-soft"
                  }`}
                >
                  <span aria-hidden="true" className="w-6 text-center">
                    {A11Y_ICON[key]}
                  </span>
                  <span className="flex-1 text-left">{t.a11y[key]}</span>
                  {on ? <span aria-hidden="true">✓</span> : null}
                </button>
              </form>
            );
          })}
        </div>
        {account ? (
          <Link
            href="/account"
            onClick={() => menu.current?.removeAttribute("open")}
            className="flex min-h-11 items-center gap-2 rounded-xl border-t border-line px-3 pt-1 text-sm font-semibold text-ink hover:bg-soft"
          >
            👤 {account}
          </Link>
        ) : null}
      </div>
    </details>
  );
}
