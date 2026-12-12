"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

const HASH = "#summary";

/**
 * Closes the sheet the same way the browser's Back button does: the sheet added one history step, going back
 * removes it, and the sheet closes when that happens. Use it for a ✕ button inside the sheet.
 */
export function closeSheet(onClose: () => void) {
  if (window.location.hash === HASH) window.history.back();
  else onClose();
}

/**
 * A side sheet: slides in from the right on a laptop, fills the screen on a phone. It is drawn outside the page's
 * forms (a portal), so nothing inside it can submit the chat. Esc, the dark backdrop, a ✕ button (closeSheet) and
 * the browser's Back button all close it; focus stays inside while open and returns to where it was afterwards.
 */
export function Sheet({
  labelledBy,
  onClose,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    // One history step, so Back closes the sheet instead of leaving the page.
    if (window.location.hash !== HASH)
      window.history.pushState(
        null,
        "",
        `${window.location.pathname}${window.location.search}${HASH}`,
      );
    const onPop = () => {
      if (window.location.hash !== HASH) onCloseRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeSheet(() => onCloseRef.current());
      } else if (e.key === "Tab") {
        // Keep keyboard focus inside the sheet.
        const items = panelRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!items?.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("popstate", onPop);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => panelRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      // Closed some other way (for example the page changed): drop the extra history step quietly.
      if (window.location.hash === HASH)
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}`,
        );
      opener?.focus?.();
    };
  }, []);

  // Only ever opened by a tap, so the page is already in the browser.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => closeSheet(onClose)}
        className="absolute inset-0 cursor-default bg-ink/40 motion-safe:animate-fade"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className="relative flex h-full w-full flex-col overflow-y-auto overscroll-contain bg-ground shadow-2xl outline-none sm:max-w-xl motion-safe:animate-sheet"
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
