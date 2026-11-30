import type { Lang } from "@/lib/i18n/lang";
import type { CardId } from "@/lib/knowledge/catalog";

/**
 * Conflict detection: an answer that clashes with the patient's own profile (an allergy, a condition) or with
 * a guideline card BiLuna read (ibuprofen in a fever answer). Plain word rules, no AI, so it costs nothing and
 * gives the same result every time. A sentence that warns against the thing ("do not take ibuprofen",
 * "আইবুপ্রোফেন খাবেন না") or leaves it to a doctor ("a doctor may prescribe antibiotics") is not a clash.
 */
export type Conflict =
  | { kind: "allergy"; term: string }
  | { kind: "condition"; term: string }
  | { kind: "guideline"; card: CardId; term: string };

const NSAIDS =
  /aspirin|ibuprofen|diclofenac|aceclofenac|naproxen|mefenamic|ketorolac|\bnsaids?\b|অ্যাসপিরিন|এসপিরিন|আইবুপ্রোফেন|আইবুপ্রুফেন|ডাইক্লোফেনাক|ন্যাপ্রোক্সেন/i;
const ANTIBIOTICS = /antibiotic|অ্যান্টিবায়োটিক|এন্টিবায়োটিক/i;

/** Medicines that belong to an allergy the patient may write by its family name. */
const FAMILIES: { name: RegExp; members: RegExp }[] = [
  {
    name: /penicillin|পেনিসিলিন/i,
    members:
      /penicillin|amoxicillin|ampicillin|cloxacillin|flucloxacillin|পেনিসিলিন|অ্যামোক্সিসিলিন|অ্যাম্পিসিলিন/i,
  },
  {
    name: /sulfa|sulpha|সালফা/i,
    members:
      /sulfa|sulpha|sulfamethoxazole|cotrimoxazole|co-trimoxazole|সালফা|কোট্রাইমক্সাজল/i,
  },
  {
    name: /aspirin|nsaid|ibuprofen|painkiller|অ্যাসপিরিন|ব্যথানাশক/i,
    members: NSAIDS,
  },
];

/** Conditions in the profile that make a common medicine risky (NHS / BNF cautions). */
const CONDITION_RULES: { condition: RegExp; label: string; risky: RegExp }[] = [
  { condition: /asthma|হাঁপানি|অ্যাজমা/i, label: "asthma", risky: NSAIDS },
  { condition: /ulcer|আলসার/i, label: "stomach ulcer", risky: NSAIDS },
  { condition: /kidney|কিডনি/i, label: "kidney disease", risky: NSAIDS },
  { condition: /pregnan|গর্ভবতী|গর্ভাবস্থা/i, label: "pregnancy", risky: NSAIDS },
  { condition: /dengue|ডেঙ্গু/i, label: "dengue", risky: NSAIDS },
];

/** What each guideline card warns against. */
const CARD_RULES: Partial<Record<CardId, { term: string; risky: RegExp }[]>> = {
  fever: [{ term: "aspirin or ibuprofen-type painkillers", risky: NSAIDS }],
  dengue: [{ term: "aspirin or ibuprofen-type painkillers", risky: NSAIDS }],
  gastric: [{ term: "aspirin or ibuprofen-type painkillers", risky: NSAIDS }],
  cold: [{ term: "antibiotics for a cold", risky: ANTIBIOTICS }],
  backPain: [
    {
      term: "long bed rest",
      risky: /bed ?rest|stay in bed|বিছানায় (শুয়ে )?(থাকুন|বিশ্রাম)/i,
    },
  ],
  jaundice: [
    {
      term: "herbal remedies or medicines a doctor did not prescribe",
      risky: /herbal|kobiraj|কবিরাজ|ভেষজ|ঝাড়ফুঁক|টোটকা/i,
    },
  ],
};

const WARNS =
  /\b(avoid|avoiding|do not|don't|dont|never|not|no|without|instead of|rather than|unless|allergic|allergy|ruled out|stop taking)\b|(^|[\s,])(না|নয়|নেই)([\s।,.!?]|$)|এড়িয়ে|বিরত|নিষেধ|ছাড়া|অ্যালার্জি|এলার্জি|বাদ দিন/i;
const DOCTOR_DECIDES = /doctor|prescri|ডাক্তার|চিকিৎসক|প্রেসক্রিপশন|ব্যবস্থাপত্র/i;

/** Sentences, split on . ! ? । and line breaks. */
const sentences = (text: string) =>
  text
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

/** A sentence that suggests the thing, not one that warns against it or leaves it to a doctor. */
const suggests = (sentence: string, risky: RegExp, doctorMayDecide: boolean) =>
  // Judged by the part of the sentence that names it: "If it does not go down, take ibuprofen" still suggests it.
  sentence
    .split(/[,;:]|\b(?:but|then|so)\b|তবে|কিন্তু|তাহলে/i)
    .some(
      (part) =>
        risky.test(part) &&
        !WARNS.test(part) &&
        !(doctorMayDecide && DOCTOR_DECIDES.test(sentence)),
    );

/** The profile line "- Allergies: …" and "- Conditions: …", as written by profileForPrompt. */
function profileField(
  profile: string | null,
  field: "Allergies" | "Conditions",
): string {
  const line = profile?.split("\n").find((l) => l.startsWith(`- ${field}:`));
  return line ? line.slice(field.length + 3).trim() : "";
}

function allergyRules(
  profile: string | null,
): { term: string; risky: RegExp }[] {
  const text = profileField(profile, "Allergies");
  if (!text || /^(none|no|nil|n\/a|নেই|না)$/i.test(text)) return [];
  return text
    .split(/[,;/]|\band\b|এবং|ও(?=\s)/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3 && !/^(none|no|nil|নেই)$/i.test(s))
    .map((term) => {
      const family = FAMILIES.find((f) => f.name.test(term));
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return {
        term: term.toLowerCase(),
        risky: family ? family.members : new RegExp(escaped, "i"),
      };
    });
}

/** Everything in the reply that clashes with the patient's profile or the cards BiLuna read. */
export function findConflicts(
  reply: string,
  cards: CardId[],
  profile: string | null,
): Conflict[] {
  const found: Conflict[] = [];
  const lines = sentences(reply);
  const add = (c: Conflict) => {
    if (!found.some((f) => f.kind === c.kind && f.term === c.term))
      found.push(c);
  };
  for (const rule of allergyRules(profile)) {
    // An allergy is a clash even when a doctor would prescribe it: the doctor must be told first.
    if (lines.some((s) => suggests(s, rule.risky, false)))
      add({ kind: "allergy", term: rule.term });
  }
  const conditions = profileField(profile, "Conditions");
  for (const rule of CONDITION_RULES) {
    if (
      rule.condition.test(conditions) &&
      lines.some((s) => suggests(s, rule.risky, false))
    ) {
      add({ kind: "condition", term: rule.label });
    }
  }
  for (const card of cards) {
    for (const rule of CARD_RULES[card] ?? []) {
      if (lines.some((s) => suggests(s, rule.risky, true)))
        add({ kind: "guideline", card, term: rule.term });
    }
  }
  return found;
}

/** The note for the AI's second draft, naming what clashed. */
export function conflictNote(conflicts: Conflict[]): string {
  const lines = conflicts.map((c) =>
    c.kind === "allergy"
      ? `- The patient is allergic to ${c.term}. Do not suggest it or any medicine of that family; say they should remind the doctor or pharmacist of this allergy.`
      : c.kind === "condition"
        ? `- The patient has ${c.term} in their profile. Do not suggest aspirin or ibuprofen-type painkillers; say a pharmacist or doctor should choose a safe one.`
        : `- The guideline you were given warns against ${c.term}. Do not suggest it; follow the guideline.`,
  );
  return `\n\nYour previous draft clashed with what you know:\n${lines.join("\n")}\nRewrite the reply without the clash.`;
}

/** The risky words for one conflict, to find the sentences to cut. */
function riskyFor(c: Conflict, profile: string | null): RegExp | null {
  if (c.kind === "allergy")
    return allergyRules(profile).find((r) => r.term === c.term)?.risky ?? null;
  if (c.kind === "condition") return NSAIDS;
  return CARD_RULES[c.card]?.find((r) => r.term === c.term)?.risky ?? null;
}

const WARNING = {
  en: (what: string) =>
    `⚠️ Safety check: a suggestion that clashed with ${what} was removed. Ask a pharmacist or doctor before taking any medicine.`,
  bn: (what: string) =>
    `⚠️ নিরাপত্তা যাচাই: ${what}-এর সঙ্গে মেলে না এমন একটি পরামর্শ সরিয়ে দেওয়া হয়েছে। কোনো ওষুধ খাওয়ার আগে ফার্মাসিস্ট বা ডাক্তারকে জিজ্ঞেস করুন।`,
};
const WHAT = {
  en: (c: Conflict) =>
    c.kind === "allergy"
      ? `your ${c.term} allergy`
      : c.kind === "condition"
        ? `your ${c.term}`
        : "the health guideline",
  bn: (c: Conflict) =>
    c.kind === "allergy"
      ? `আপনার ${c.term} অ্যালার্জি`
      : c.kind === "condition"
        ? `আপনার ${c.term}`
        : "স্বাস্থ্য নির্দেশিকা",
};

/**
 * Last resort when the second draft still clashes: the sentences that suggest the risky thing are cut, and a
 * short warning says so. Never shows the patient something that goes against their own allergy.
 */
export function removeConflicts(
  reply: string,
  conflicts: Conflict[],
  cards: CardId[],
  profile: string | null,
  lang: Lang,
): string {
  const risky = conflicts
    .map((c) => riskyFor(c, profile))
    .filter((r): r is RegExp => r !== null);
  const doctorMayDecide = conflicts.every((c) => c.kind === "guideline");
  const kept: string[] = [];
  for (const line of reply.split("\n")) {
    // Blank lines between paragraphs stay; a line whose every sentence was cut goes.
    if (!line.trim()) {
      kept.push("");
      continue;
    }
    const left = sentences(line).filter(
      (s) => !risky.some((r) => suggests(s, r, doctorMayDecide)),
    );
    if (left.length) kept.push(left.join(" "));
  }
  const text = kept
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const warning = WARNING[lang](WHAT[lang](conflicts[0]));
  // If something still clashes (it should not), only the warning is shown.
  return findConflicts(text, cards, profile).length
    ? warning
    : `${text}\n\n${warning}`.trim();
}

/** Medicine kinds the patient's allergy or condition matters for, in plain words. */
const REMINDER_TOPICS: { applies: RegExp; topic: RegExp }[] = [
  {
    applies: /penicillin|পেনিসিলিন|sulfa|sulpha|সালফা/i,
    topic:
      /antibiotic|অ্যান্টিবায়োটিক|এন্টিবায়োটিক|penicillin|amoxicillin|পেনিসিলিন/i,
  },
  {
    applies:
      /aspirin|nsaid|ibuprofen|অ্যাসপিরিন|asthma|হাঁপানি|অ্যাজমা|ulcer|আলসার|kidney|কিডনি/i,
    topic:
      /painkiller|pain relief|pain medicine|ব্যথানাশক|ব্যথার ওষুধ|aspirin|ibuprofen/i,
  },
];

/**
 * When the answer talks about a kind of medicine the patient's allergy or condition matters for (antibiotics
 * with a penicillin allergy, painkillers with asthma) and does not mention it, one plain line reminds them.
 * Placed above the confidence line.
 */
export function profileReminder(
  reply: string,
  profile: string | null,
  lang: Lang,
  confidencePrefixes: string[],
): string {
  const allergies = profileField(profile, "Allergies");
  const conditions = profileField(profile, "Conditions");
  const facts = [allergies, conditions].filter(Boolean);
  if (!facts.length) return reply;
  const relevant = REMINDER_TOPICS.find(
    (r) => facts.some((f) => r.applies.test(f)) && r.topic.test(reply),
  );
  if (!relevant) return reply;
  const which =
    [allergies, conditions].find((f) => f && relevant.applies.test(f)) ?? "";
  const name =
    which
      .split(/[,;]/)
      .find((w) => relevant.applies.test(w))
      ?.trim() ?? which;
  if (reply.toLowerCase().includes(name.toLowerCase())) return reply;
  const isAllergy = Boolean(allergies && relevant.applies.test(allergies));
  const line =
    lang === "bn"
      ? isAllergy
        ? `⚠️ আপনার প্রোফাইলে ${name} অ্যালার্জি লেখা আছে: কোনো ওষুধ বেছে নেওয়ার আগে ডাক্তার বা ফার্মাসিস্টকে তা মনে করিয়ে দিন।`
        : `⚠️ আপনার প্রোফাইলে ${name} লেখা আছে: কোনো ওষুধ বেছে নেওয়ার আগে ডাক্তার বা ফার্মাসিস্টকে তা বলুন।`
      : isAllergy
        ? `⚠️ Your profile says you are allergic to ${name}: remind the doctor or pharmacist before any medicine is chosen.`
        : `⚠️ Your profile says you have ${name}: tell the doctor or pharmacist before any medicine is chosen.`;
  const lines = reply.split("\n");
  const at = lines.findIndex((l) =>
    confidencePrefixes.some((p) => l.trim().startsWith(p)),
  );
  if (at < 0) return `${reply}\n\n${line}`;
  lines.splice(at, 0, line, "");
  return lines.join("\n");
}
