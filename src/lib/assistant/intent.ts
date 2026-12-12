/**
 * The do-anything chat: when a message sounds like a request ("Napa er dam koto", "hospitals in Mirpur", "remind me
 * to take Seclo at 8am"), BiLuna works out which of its own features can do it and shows the result as a card.
 * Ordinary health talk, and anything the danger check catches, goes to the normal health chat. The AI is asked only
 * when a message sounds like a request, to stay within the free AI allowance.
 */
import type { Lang } from "@/lib/i18n/lang";

export const TOOLS = [
  "price",
  "find_care",
  "doctors",
  "doses",
  "add_medicine",
  "ask_pharmacist",
  "stock",
  "dgda",
  "recall",
  "papers",
  "open",
  "help",
  "answer",
  "none",
] as const;
export type Tool = (typeof TOOLS)[number];

export const FEATURES = [
  "body3d",
  "pharmacy_finder",
  "medicine",
  "navigator",
  "emergency_list",
  "doctors",
  "academy",
  "prices",
  "expenses",
  "financial_help",
  "profile",
  "dashboard",
] as const;
export type Feature = (typeof FEATURES)[number];

export type Intent = {
  tool: Tool;
  medicine: string;
  area: string;
  kind: "hospital" | "clinic" | "diagnostic";
  query: string;
  feature: Feature | null;
  /** For a reminder: the dose words exactly as the person wrote them, e.g. "1 tablet after food". */
  dose: string;
  /** For a reminder: times of day as HH:MM, only when the person said them. */
  times: string[];
  /** For a pharmacist: the person's question in their own words. */
  question: string;
};

const lower = (s: string) => s.toLowerCase();

/** Words that point at one of BiLuna's features (English, Bangla and Banglish). */
const REQUEST =
  /\b(price\w*|cost\w*|mrp|dam|daam|koto\s*taka|hospital\w*|clinic\w*|diagnostic\w*|near\s*me|nearby|kache|appointment\w*|doctor\s*(dekhate|lagbe|chai)|dose|doses|next\s*medicine|remind\w*|alarm\w*|pharmac\w*|stock|dgda|registered|genuine|fake|recall\w*|banned|research\w*|paper\w*|stud(y|ies)|journal\w*|open|show\s*me|dekhao|khulo|3d|anatomy|grant\w*|financial\s*help|expense\w*|budget|ambulance\w*)\b/i;
const REQUEST_BN =
  /দাম|মূল্য|কত টাকা|হাসপাতাল|ক্লিনিক|ডায়াগনস্টিক|কাছে|কাছাকাছি|অ্যাপয়েন্টমেন্ট|ডোজ|কখন খাব|মনে করিয়ে|রিমাইন্ডার|ফার্মাসিস্ট|ফার্মেসি|স্টক|নিবন্ধিত|আসল|নকল|প্রত্যাহার|নিষিদ্ধ|গবেষণা|খুলুন|দেখান|থ্রিডি|অনুদান|আর্থিক সাহায্য|খরচ|বাজেট|অ্যাম্বুলেন্স/;
/** A question form ("what is", "why", "কেন") that could be about anything, health or not. */
const QUESTION =
  /^(what|why|how|who|when|where|which|explain|tell me about|define)\b|\?$|^(keno|ki|kivabe|kothay)\b|কেন|কী|কি\s|কীভাবে|কোথায়|কে\s/i;
/** Symptoms and body words: a question with these is health talk, answered by the health chat as before. */
const HEALTH =
  /\b(pain|ache|fever|cough|cold|vomit|diarrh|bleed|rash|itch|swell|dizzy|headache|stomach|chest|breath|pregnan|period|blood\s*pressure|sugar|diabet|infection|symptom|sick|ill|hurt|medicine|tablet|syrup|disease|cancer|heart|kidney|liver|lung|brain|skin|eye|ear|tooth|teeth|baby|child)\b|ব্যথা|জ্বর|কাশি|সর্দি|বমি|ডায়রিয়া|রক্ত|চুলকানি|ফোলা|মাথা|পেট|বুক|শ্বাস|গর্ভ|মাসিক|প্রেশার|ডায়াবেটিস|সংক্রমণ|অসুখ|ওষুধ|রোগ/i;

/** Does this message sound like a request one of BiLuna's features can do (or a non-health question)? */
export function looksLikeRequest(text: string): boolean {
  const t = text.trim();
  if (t.length < 3 || t.length > 600) return false;
  if (REQUEST.test(t) || REQUEST_BN.test(t)) return true;
  // A plain question that is not about symptoms or the body may be a general question for the Academy way.
  return QUESTION.test(lower(t)) && !HEALTH.test(t);
}

/** The AI's instructions for working out the request. It returns only JSON and copies the person's own words. */
export function intentRequest(text: string): { system: string; user: string } {
  const system = `You route messages for BiLuna, a Bangladesh healthcare companion app. Read the user's message (English, Bangla or Banglish) and reply with ONLY one JSON object, no other text:
{"tool": one of ${JSON.stringify(TOOLS)}, "medicine": "", "area": "", "kind": "hospital"|"clinic"|"diagnostic", "query": "", "feature": one of ${JSON.stringify(FEATURES)} or null, "dose": "", "times": [], "question": ""}

Tools:
- price: the user asks a medicine's price. Put the medicine name in "medicine".
- find_care: the user wants a hospital, clinic or diagnostic centre (set "kind"). Put a place they named in "area" (empty if none, e.g. "near me").
- doctors: the user wants a doctor or an appointment with a doctor on BiLuna.
- doses: the user asks which medicines to take today or when the next dose is.
- add_medicine: the user asks to add a medicine or set a reminder for it. "medicine" = the name they wrote. "dose" = the dose words exactly as they wrote them, or "" if they gave none. "times" = times of day they said, as 24-hour "HH:MM" (8am = "08:00", রাত ১০টা = "22:00"), or [] if they gave none. Never guess a dose or a time.
- ask_pharmacist: the user wants to ask a pharmacist something. "question" = their question in their own words.
- stock: the user asks which pharmacy has a medicine. "medicine" = the name.
- dgda: the user asks whether a medicine is registered, genuine or fake. "medicine" = the name.
- recall: the user asks whether a medicine was recalled, banned or has a safety alert. "medicine" = the name.
- papers: the user wants research papers or studies. "query" = the topic in English.
- open: the user asks to open a part of the app. Set "feature".
- help: the user wants help paying for treatment, a grant, or financial assistance.
- answer: a general knowledge question that is NOT about the user's own health, symptoms, body, medicines or a disease (for example history, science, technology, how something works). "query" = the question.
- none: anything else, including any health question, symptom, worry or advice about the user's body or a disease. When unsure, use "none".

Leave fields you do not need as "" or [] or null. Never add facts the user did not say.`;
  return { system, user: text.slice(0, 600) };
}

const clean = (v: unknown, max: number) =>
  typeof v === "string"
    ? v
        .replace(/[\u0000-\u001f<>]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

/** Reads the AI's answer; null when it is not usable JSON or names an unknown tool. */
export function parseIntent(raw: string): Intent | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
  const tool = (TOOLS as readonly string[]).includes(String(o.tool))
    ? (o.tool as Tool)
    : null;
  if (!tool) return null;
  const feature = (FEATURES as readonly string[]).includes(String(o.feature))
    ? (o.feature as Feature)
    : null;
  const kind =
    o.kind === "clinic" || o.kind === "diagnostic" ? o.kind : "hospital";
  const times = Array.isArray(o.times)
    ? [
        ...new Set(
          o.times.filter(
            (t): t is string =>
              typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t),
          ),
        ),
      ].slice(0, 6)
    : [];
  const intent: Intent = {
    tool,
    medicine: clean(o.medicine, 80),
    area: clean(o.area, 80),
    kind,
    query: clean(o.query, 300),
    feature,
    dose: clean(o.dose, 120),
    times,
    question: clean(o.question, 500),
  };
  // A tool that needs a medicine name, a topic or a feature and did not get one is not usable.
  if (
    ["price", "stock", "dgda", "recall", "add_medicine"].includes(tool) &&
    intent.medicine.length < 2
  )
    return null;
  if ((tool === "papers" || tool === "answer") && intent.query.length < 3)
    return null;
  if (tool === "open" && !intent.feature) return null;
  if (tool === "ask_pharmacist" && intent.question.length < 5) return null;
  return intent;
}

/** Where each feature opens. */
export const FEATURE_HREF: Record<Feature, string> = {
  body3d: "/patient?panel=body",
  pharmacy_finder: "/patient/medicine#pharmacies",
  medicine: "/patient/medicine",
  navigator: "/patient/navigator",
  emergency_list: "/patient/navigator?tab=emergency",
  doctors: "/patient/navigator?tab=doctors",
  academy: "/patient/academy",
  prices: "/patient/economics?tab=prices",
  expenses: "/patient/economics?tab=expenses",
  financial_help: "/patient/economics?tab=help",
  profile: "/patient/intelligence",
  dashboard: "/patient/dashboard",
};

/** The card BiLuna shows for a request, stored with its reply so the chat shows it again later. */
export type Card =
  | {
      kind: "prices";
      medicine: string;
      lines: {
        kind: "confirmed" | "printed" | "reported";
        name: string;
        price: number | null;
        source: string;
        date: string | null;
        where?: string;
      }[];
    }
  | {
      kind: "places";
      area: string;
      search: "hospital" | "clinic" | "diagnostic";
      at: string;
      places: {
        name: string;
        distance: number;
        phone: string;
        lat: number;
        lon: number;
        emergency: boolean;
      }[];
    }
  | { kind: "find"; search: "hospital" | "clinic" | "diagnostic" }
  | {
      kind: "doctors";
      doctors: {
        id: string;
        name: string;
        specialty: string | null;
        workplace: string | null;
      }[];
    }
  | {
      kind: "doses";
      rows: { name: string; slot: string; status: string | null }[];
      next: { name: string; slot: string } | null;
    }
  | { kind: "confirm_medicine"; name: string; dose: string; times: string[] }
  | { kind: "confirm_pharmacist"; question: string }
  | {
      kind: "stock";
      medicine: string;
      hits: {
        pharmacy: string;
        area: string;
        phone: string | null;
        name: string;
        price: number | null;
        inStock: boolean;
        updatedAt: string;
      }[];
    }
  | {
      kind: "dgda";
      medicine: string;
      rows: {
        tradeName: string;
        generic: string | null;
        form: string | null;
        company: string | null;
        dar: string | null;
      }[];
    }
  | {
      kind: "recall";
      medicine: string;
      alerts: {
        product: string;
        reason: string | null;
        issuedOn: string | null;
        source: string;
        action: string | null;
      }[];
    }
  | {
      kind: "papers";
      query: string;
      papers: {
        title: string;
        url: string;
        year: number | null;
        venue: string | null;
        authors: string;
      }[];
    }
  | { kind: "open"; feature: Feature }
  | { kind: "help" }
  | {
      kind: "answer";
      level: string;
      others: { text: string; why: string }[];
      sources: { title: string; url: string; kind: "wiki" | "paper" }[];
    };

const OPEN = "[[card]]";
const CLOSE = "[[/card]]";

export const cardTag = (card: Card) => `${OPEN}${JSON.stringify(card)}${CLOSE}`;

/** Takes the card out of a stored reply: the words to show, and the card (or null). */
export function extractCard(body: string): { text: string; card: Card | null } {
  const i = body.indexOf(OPEN);
  const j = body.indexOf(CLOSE, i);
  if (i < 0 || j < 0) return { text: body, card: null };
  let card: Card | null = null;
  try {
    const parsed = JSON.parse(body.slice(i + OPEN.length, j)) as Card;
    card =
      parsed && typeof parsed === "object" && typeof parsed.kind === "string"
        ? parsed
        : null;
  } catch {
    card = null;
  }
  return {
    text: (body.slice(0, i) + body.slice(j + CLOSE.length)).trim(),
    card,
  };
}

/** The short line above each card, in the language the person wrote in. */
export function cardLead(card: Card, lang: Lang): string {
  const bn = lang === "bn";
  switch (card.kind) {
    case "prices":
      return bn
        ? `${card.medicine} এর দাম, প্রতিটির উৎসসহ:`
        : `Prices for ${card.medicine}, each with its source:`;
    case "places":
      return bn
        ? `${card.area} এর কাছের জায়গা, দূরত্ব অনুযায়ী:`
        : `Places near ${card.area}, by distance:`;
    case "find":
      return bn
        ? "কাছের জায়গা খুঁজতে আপনার অবস্থান লাগবে:"
        : "To find places near you, BiLuna needs your location:";
    case "doctors":
      return bn ? "বিলুনার যাচাই করা ডাক্তার:" : "Checked doctors on BiLuna:";
    case "doses":
      return bn ? "আজ আপনার ওষুধ:" : "Your medicines today:";
    case "confirm_medicine":
      return bn
        ? "এই ওষুধটি যোগ করব? আগে দেখে নিন:"
        : "Add this medicine? Please check it first:";
    case "confirm_pharmacist":
      return bn
        ? "এই প্রশ্নটি একজন ফার্মাসিস্টকে পাঠাব?"
        : "Send this question to a pharmacist?";
    case "stock":
      return bn
        ? `কোন বিলুনা ফার্মেসিতে ${card.medicine} আছে:`
        : `BiLuna pharmacies that list ${card.medicine}:`;
    case "dgda":
      return bn
        ? `ডিজিডিএ নিবন্ধনে ${card.medicine}:`
        : `${card.medicine} in the DGDA register:`;
    case "recall":
      return bn
        ? `${card.medicine} নিয়ে সরকারি সতর্কতা:`
        : `Official alerts about ${card.medicine}:`;
    case "papers":
      return bn
        ? "গবেষণাপত্র (ওপেনঅ্যালেক্স থেকে):"
        : "Research papers (from OpenAlex):";
    case "open":
      return bn ? "এখানে খুলুন:" : "Open it here:";
    case "help":
      return bn ? "চিকিৎসার খরচে সাহায্য:" : "Help paying for treatment:";
    case "answer":
      return "";
  }
}
