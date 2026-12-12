import "server-only";
import { detectDanger } from "@/lib/health/danger";
import type { Lang } from "@/lib/i18n/lang";
import { looksLikeRequest } from "./intent";
import { readIntent, runTool } from "./tools";

/**
 * The do-anything chat's first step for every message: a message that sounds like a request (and is not an
 * emergency) is worked out by the AI and run by the right BiLuna feature. Anything else returns null, and the normal
 * health chat answers, as before.
 */
export async function routeRequest(
  words: string,
  lang: Lang,
): Promise<string | null> {
  if (!looksLikeRequest(words) || detectDanger(words)) return null;
  const intent = await readIntent(words);
  if (!intent) return null;
  return runTool(intent, lang);
}
