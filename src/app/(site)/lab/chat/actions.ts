"use server";

import { labAllowed } from "@/lib/ai/lab-allowed";
import { getA11y } from "@/lib/a11y/server";
import type { Attachment } from "@/lib/health/attachment";
import { askBiLuna, type ChatTurn } from "@/lib/health/model";
import { routeRequest } from "@/lib/assistant/route";
import {
  handleSend,
  MAX_MESSAGE_LENGTH,
  type SendResult,
} from "@/lib/health/send";
import type { Lang } from "@/lib/i18n/lang";
import { LAB_PROFILES, type LabProfile } from "@/lib/lab/profiles";

/**
 * The test chat's send, on preview links only: the full BiLuna path (coordinator, safety, conflicts, sources),
 * with nothing saved and no account. The chat so far comes from the page, cut to the last 12 messages.
 */
export async function labSend(
  profileKey: LabProfile,
  input: {
    text: string;
    attachment: Attachment | null;
    lang: Lang;
    history: ChatTurn[];
  },
): Promise<SendResult> {
  if (!labAllowed()) return { ok: false, error: "error" };
  const history: ChatTurn[] = (
    Array.isArray(input.history) ? input.history : []
  )
    .filter(
      (m) =>
        m &&
        (m.author === "patient" || m.author === "biluna") &&
        typeof m.body === "string",
    )
    .slice(-12)
    .map((m) => ({
      author: m.author,
      body: m.body.slice(0, MAX_MESSAGE_LENGTH * 2),
    }));
  const a = input.attachment;
  const attachment =
    a &&
    typeof a.name === "string" &&
    typeof a.mediaType === "string" &&
    typeof a.data === "string"
      ? { name: a.name, mediaType: a.mediaType, data: a.data }
      : undefined;
  const profile =
    LAB_PROFILES[profileKey in LAB_PROFILES ? profileKey : "none"];
  const simple = (await getA11y()).includes("simple");
  let saved: ChatTurn | null = null;
  return handleSend(
    {
      conversationId: "lab",
      text: String(input.text ?? ""),
      attachment,
      lang: input.lang === "bn" ? "bn" : "en",
    },
    {
      createConversation: async () => "lab",
      addMessage: async (_id, author, body) => {
        if (author === "patient") saved = { author, body };
        return { ok: true, id: `lab-${author}-${Date.now()}` };
      },
      loadHistory: async () => (saved ? [...history, saved] : history),
      loadProfile: async () => profile,
      ask: (h, lang, p, file) =>
        askBiLuna(h, lang, { profile: p, attachment: file, simple }),
      logEvent: async () => {},
      route: routeRequest,
    },
  );
}
