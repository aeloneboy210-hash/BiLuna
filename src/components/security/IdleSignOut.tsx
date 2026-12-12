"use client";

import { useEffect } from "react";
import { idleSignOutAction } from "@/lib/security/actions";
import { IDLE_LIMIT_MS } from "@/lib/security/logic";

const KEY = "biluna_last_active";

/**
 * Signs a person out after 2 hours without using BiLuna in any tab, so a phone or shared computer left open does not
 * stay signed in. Activity in one tab counts for all of them (shared through local storage when it is available).
 */
export function IdleSignOut() {
  useEffect(() => {
    let last = Date.now();
    const mark = () => {
      last = Date.now();
      try {
        localStorage.setItem(KEY, String(last));
      } catch {}
    };
    const latest = () => {
      try {
        const other = Number(localStorage.getItem(KEY));
        if (Number.isFinite(other) && other > last) last = other;
      } catch {}
      return last;
    };
    mark();
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    for (const e of events) window.addEventListener(e, mark, { passive: true });
    const timer = window.setInterval(() => {
      if (Date.now() - latest() > IDLE_LIMIT_MS) {
        window.clearInterval(timer);
        void idleSignOutAction();
      }
    }, 60_000);
    return () => {
      window.clearInterval(timer);
      for (const e of events) window.removeEventListener(e, mark);
    };
  }, []);
  return null;
}
