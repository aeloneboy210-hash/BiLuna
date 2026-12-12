"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SettingsMenu } from "@/components/SettingsMenu";
import { EmergencyButton } from "@/components/health/EmergencyButton";
import { Icon } from "@/components/ui/Icon";
import { signOut } from "@/lib/auth/sign-out";
import type { ConversationSummary } from "@/lib/health/chat-store";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import type { IconName } from "@/lib/ui/icons";
import { ChatUIContext } from "./chat-ui";

export type FrameLink = { href: string; icon: IconName; label: string };

const SIDEBAR_KEY = "biluna-sidebar";

/**
 * The patient app frame, laid out like a chat app: a slim icon rail on the left that opens into a sidebar (new chat,
 * search, recent chats, features), a top bar with the chat's title, the desk button for the 3D anatomy panel and
 * "Share with a doctor", then the page. On the chat the page fills the screen; other pages scroll under the top bar.
 */
export function PatientFrame({
  dict,
  lang,
  displayName,
  conversations,
  features,
  chatMode,
  children,
}: {
  dict: Dictionary;
  lang: Lang;
  displayName: string;
  conversations: ConversationSummary[];
  features: FrameLink[];
  /** The preview test page shows the chat layout on its own address. */
  chatMode?: boolean;
  children: ReactNode;
}) {
  const f = dict.frame;
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const onChat = chatMode ?? pathname === "/patient";
  const activeId = onChat ? params.get("c") : null;
  const [open, setOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [query, setQuery] = useState("");
  const [bodyOpen, setBodyOpen] = useState(
    () => params.get("panel") === "body",
  );
  const [shareAsked, setShareAsked] = useState(0);
  const [title, setTitle] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // The sidebar stays open or closed as the person left it, on this device.
  useEffect(() => {
    try {
      if (window.localStorage.getItem(SIDEBAR_KEY) === "open")
        queueMicrotask(() => setOpen(true));
    } catch {}
  }, []);
  const toggle = () =>
    setOpen((o) => {
      try {
        window.localStorage.setItem(SIDEBAR_KEY, o ? "closed" : "open");
      } catch {}
      return !o;
    });

  const shownChats = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? conversations.filter((c) => c.title.toLowerCase().includes(q))
      : conversations;
  }, [conversations, query]);
  const chatTitle = onChat
    ? (conversations.find((c) => c.id === activeId)?.title ??
      title ??
      f.untitled)
    : null;
  const initial = displayName.trim().slice(0, 1).toUpperCase();

  function openBody() {
    if (onChat) setBodyOpen(!bodyOpen);
    else router.push("/patient?panel=body");
  }

  const searchNow = () => {
    if (!open) toggle();
    setDrawer(true);
    window.setTimeout(() => searchRef.current?.focus(), 50);
  };

  const railButton =
    "flex h-11 w-11 items-center justify-center rounded-xl text-body hover:bg-soft hover:text-brand";

  const panel = (inDrawer: boolean) => (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <Link href="/" className="flex items-center gap-2">
          <Image
            src="/brand/logo-small-v4.webp"
            alt=""
            width={160}
            height={151}
            className="brand-art h-9 w-auto"
          />
          <span className="text-gradient font-display text-xl leading-none font-bold">
            {dict.brand.name}
          </span>
        </Link>
        <button
          type="button"
          onClick={inDrawer ? () => setDrawer(false) : toggle}
          aria-label={f.closeSidebar}
          title={f.closeSidebar}
          className={railButton}
        >
          <Icon name="panel" className="h-5 w-5" />
        </button>
      </div>
      <Link
        href="/patient"
        onClick={() => setDrawer(false)}
        className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink hover:bg-soft"
      >
        <Icon name="pencil" className="h-5 w-5 text-brand" />
        {f.newChat}
      </Link>
      <label className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm">
        <Icon name="search" className="h-4 w-4 shrink-0 text-muted" />
        <span className="sr-only">{f.searchChats}</span>
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={f.searchChats}
          className="min-w-0 flex-1 bg-transparent placeholder:text-muted"
        />
      </label>
      <nav aria-label={f.features} className="flex flex-col gap-0.5">
        <p className="px-3 pt-1 text-xs font-semibold tracking-wide text-muted uppercase">
          {f.features}
        </p>
        <button
          type="button"
          onClick={() => {
            setDrawer(false);
            openBody();
          }}
          className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-body hover:bg-soft hover:text-ink"
        >
          <Icon name="skullSearch" className="h-5 w-5 shrink-0 text-cyan" />
          {f.body3d}
        </button>
        {features.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            onClick={() => setDrawer(false)}
            aria-current={pathname === l.href ? "page" : undefined}
            className={`flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium ${
              pathname === l.href
                ? "bg-tint text-ink"
                : "text-body hover:bg-soft hover:text-ink"
            }`}
          >
            <Icon name={l.icon} className="h-5 w-5 shrink-0 text-cyan" />
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="flex min-h-0 flex-1 flex-col gap-0.5">
        <p className="px-3 pt-1 text-xs font-semibold tracking-wide text-muted uppercase">
          {f.recents}
        </p>
        <ul className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
          {shownChats.length ? (
            shownChats.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/patient?c=${c.id}`}
                  onClick={() => setDrawer(false)}
                  aria-current={c.id === activeId ? "page" : undefined}
                  className={`block truncate rounded-xl px-3 py-2 text-sm ${c.id === activeId ? "bg-tint font-semibold text-ink" : "text-body hover:bg-soft hover:text-ink"}`}
                >
                  {c.title}
                </Link>
              </li>
            ))
          ) : (
            <li className="px-3 py-2 text-sm text-muted">
              {query ? f.noMatch : dict.health.noChats}
            </li>
          )}
        </ul>
      </div>
      <div className="flex flex-col gap-0.5 border-t border-line pt-2">
        <Link
          href="/account"
          className="flex min-h-11 items-center gap-3 rounded-xl px-2 hover:bg-soft"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand font-display text-sm font-bold text-on-brand"
          >
            {initial}
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm font-semibold text-ink">
              {displayName}
            </span>
            <span className="text-xs text-muted">{f.account}</span>
          </span>
        </Link>
        <form action={signOut}>
          <button
            type="submit"
            className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-body hover:bg-soft hover:text-ink"
          >
            <Icon name="logout" className="h-5 w-5 text-cyan" />
            {dict.nav.signOut}
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <ChatUIContext.Provider
      value={{ bodyOpen, setBodyOpen, shareAsked, setTitle, inFrame: true }}
    >
      <div className="flex h-dvh w-full overflow-hidden">
        {/* Laptop: the rail, or the open sidebar. */}
        {open ? (
          <aside className="hidden w-72 shrink-0 border-r border-line bg-surface lg:block">
            {panel(false)}
          </aside>
        ) : (
          <aside
            className="hidden w-16 shrink-0 flex-col items-center gap-1 border-r border-line bg-surface py-3 lg:flex"
            aria-label={f.menu}
          >
            <button
              type="button"
              onClick={toggle}
              aria-label={f.openSidebar}
              title={f.openSidebar}
              className={railButton}
            >
              <Icon name="panel" className="h-5 w-5" />
            </button>
            <Link
              href="/patient"
              aria-label={f.newChat}
              title={f.newChat}
              className={railButton}
            >
              <Icon name="pencil" className="h-5 w-5" />
            </Link>
            <button
              type="button"
              onClick={searchNow}
              aria-label={f.searchChats}
              title={f.searchChats}
              className={railButton}
            >
              <Icon name="search" className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={toggle}
              aria-label={f.recents}
              title={f.recents}
              className={railButton}
            >
              <Icon name="history" className="h-5 w-5" />
            </button>
            <span className="my-1 h-px w-8 bg-line" aria-hidden="true" />
            <button
              type="button"
              onClick={openBody}
              aria-label={f.body3d}
              title={f.body3d}
              aria-pressed={onChat && bodyOpen}
              className={`${railButton} ${onChat && bodyOpen ? "bg-tint text-brand" : ""}`}
            >
              <Icon name="skullSearch" className="h-5 w-5" />
            </button>
            {features.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-label={l.label}
                title={l.label}
                aria-current={pathname === l.href ? "page" : undefined}
                className={`${railButton} ${pathname === l.href ? "bg-tint text-brand" : ""}`}
              >
                <Icon name={l.icon} className="h-5 w-5" />
              </Link>
            ))}
            <div className="mt-auto flex flex-col items-center gap-1">
              <Link
                href="/account"
                aria-label={f.account}
                title={displayName}
                className="flex h-11 w-11 items-center justify-center rounded-full"
              >
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-brand font-display text-sm font-bold text-on-brand"
                >
                  {initial}
                </span>
              </Link>
            </div>
          </aside>
        )}

        {/* Phone: the same sidebar as a drawer. */}
        {drawer ? (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={f.menu}
          >
            <div className="h-full w-[85%] max-w-xs bg-surface shadow-xl">
              {panel(true)}
            </div>
            <button
              type="button"
              aria-label={f.closeSidebar}
              className="flex-1 bg-ink/30"
              onClick={() => setDrawer(false)}
            />
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line bg-surface/90 px-2 backdrop-blur sm:px-3">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              aria-label={f.openSidebar}
              title={f.openSidebar}
              className={`${railButton} lg:hidden`}
            >
              <Icon name="menu" className="h-5 w-5" />
            </button>
            <Link
              href="/patient"
              aria-label={f.newChat}
              title={f.newChat}
              className={`${railButton} lg:hidden`}
            >
              <Icon name="pencil" className="h-5 w-5" />
            </Link>
            <div className="flex min-w-0 items-center gap-1">
              <span className="truncate px-1 text-[0.95rem] font-semibold text-ink">
                {chatTitle ?? dict.brand.name}
              </span>
              <button
                type="button"
                onClick={openBody}
                aria-pressed={onChat && bodyOpen}
                aria-label={f.body3dHint}
                title={f.body3dHint}
                className={`flex h-10 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold ${onChat && bodyOpen ? "bg-tint text-brand" : "text-body hover:bg-soft hover:text-brand"}`}
              >
                <span className="relative">
                  <Icon name="desk" className="h-5 w-5" />
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-ok"
                  />
                </span>
                <span className="hidden sm:inline">{f.body3d}</span>
              </button>
            </div>
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              {onChat && activeId ? (
                <button
                  type="button"
                  onClick={() => setShareAsked((n) => n + 1)}
                  className="hidden min-h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-body hover:bg-soft hover:text-brand sm:flex"
                >
                  <Icon name="share" className="h-4 w-4" />
                  {f.share}
                </button>
              ) : null}
              <EmergencyButton
                label={dict.nav.emergency}
                t={dict.health.danger}
              />
              <SettingsMenu
                current={lang}
                t={dict.nav}
                account={dict.account.menu}
              />
              {onChat ? (
                <button
                  type="button"
                  onClick={() => setBodyOpen(!bodyOpen)}
                  aria-pressed={bodyOpen}
                  aria-label={bodyOpen ? f.closePanel : f.body3dHint}
                  title={bodyOpen ? f.closePanel : f.body3dHint}
                  className={`${railButton} hidden md:flex ${bodyOpen ? "bg-tint text-brand" : ""}`}
                >
                  <Icon name="panel" className="h-5 w-5 -scale-x-100" />
                </button>
              ) : null}
            </div>
          </header>

          {onChat ? (
            <main id="content" className="flex min-h-0 flex-1 flex-col">
              {children}
            </main>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <main
                id="content"
                className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-3 py-5 sm:px-6"
              >
                {children}
              </main>
              <p className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-4 px-3 pb-4 text-xs text-muted sm:px-6">
                <span>{dict.welcome.prototype}</span>
                <Link href="/privacy" className="font-semibold hover:text-ink">
                  {dict.legal.privacy}
                </Link>
                <Link href="/terms" className="font-semibold hover:text-ink">
                  {dict.legal.terms}
                </Link>
                <Link
                  href="/account/privacy"
                  className="font-semibold hover:text-ink"
                >
                  {dict.security.link.title}
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </ChatUIContext.Provider>
  );
}
