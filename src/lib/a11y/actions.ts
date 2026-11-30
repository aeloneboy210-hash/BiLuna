"use server";

import { cookies } from "next/headers";
import {
  A11Y_COOKIE,
  A11Y_KEYS,
  parseA11y,
  toggleKey,
  type A11yKey,
} from "./prefs";

/** Turns one accessibility mode on or off. Server actions are public endpoints, so the key is checked. */
export async function toggleA11y(key: A11yKey): Promise<void> {
  if (!A11Y_KEYS.includes(key)) return;
  const store = await cookies();
  const next = toggleKey(parseA11y(store.get(A11Y_COOKIE)?.value), key);
  store.set(A11Y_COOKIE, next.join(","), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
