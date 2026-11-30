/**
 * Accessibility modes, chosen under Settings and kept in a cookie: large text, high contrast, less motion,
 * and simple words (BiLuna answers in short, everyday sentences). Each one adds a class to <html>.
 */
export const A11Y_KEYS = ["large", "contrast", "calm", "simple"] as const;
export type A11yKey = (typeof A11Y_KEYS)[number];
export const A11Y_COOKIE = "biluna-a11y";

/** The cookie value is never trusted: unknown words are dropped. */
export function parseA11y(value: string | undefined | null): A11yKey[] {
  const words = (value ?? "").split(/[\s,]+/);
  return A11Y_KEYS.filter((k) => words.includes(k));
}

export const toggleKey = (current: A11yKey[], key: A11yKey): A11yKey[] =>
  current.includes(key)
    ? current.filter((k) => k !== key)
    : A11Y_KEYS.filter((k) => k === key || current.includes(k));

export const a11yClasses = (keys: A11yKey[]) =>
  keys.map((k) => `a11y-${k}`).join(" ");
