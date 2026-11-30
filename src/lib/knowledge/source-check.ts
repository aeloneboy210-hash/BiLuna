import type { CardId } from "./catalog";
import { CONTENT } from "./content";

/**
 * Source verification: does the answer really follow the guideline cards BiLuna read? Each card is broken into
 * the advice ideas it contains (rest, fluids, ORS, mosquito nets…); the answer, in English or Bangla, is
 * checked for the same ideas. A card the answer shares at least two ideas with (one of them specific, not just
 * "see a doctor") is marked ✔ under the answer. Plain word rules, so it costs no AI allowance. A clash with a
 * card is caught separately, by conflicts.ts, and fixed before the patient sees the answer.
 */
type Concept = { id: string; en: RegExp; bn: RegExp; generic?: boolean };

const CONCEPTS: Concept[] = [
  {
    id: "doctor",
    en: /\bdoctor|health worker|health cent/i,
    bn: /ডাক্তার|চিকিৎসক|স্বাস্থ্যকর্মী/,
    generic: true,
  },
  {
    id: "urgent",
    en: /hospital|\b999\b|emergency|urgent/i,
    bn: /হাসপাতাল|৯৯৯|999|জরুরি/,
    generic: true,
  },
  {
    id: "pharmacist",
    en: /pharmac/i,
    bn: /ফার্মাসিস্ট|ফার্মেসি|ওষুধের দোকান/,
    generic: true,
  },
  {
    id: "fluids",
    en: /\bwater\b|fluids?\b|drink plenty|hydrat|\bsoup\b|juice/i,
    bn: /পানি|তরল|শরবত|স্যুপ/,
  },
  { id: "rest", en: /\brest\b/i, bn: /বিশ্রাম/ },
  { id: "ors", en: /\bors\b|oral rehydration/i, bn: /স্যালাইন|ওআরএস/ },
  { id: "paracetamol", en: /paracetamol|\bnapa\b/i, bn: /প্যারাসিটামল|নাপা/ },
  { id: "nsaid", en: /aspirin|ibuprofen/i, bn: /অ্যাসপিরিন|এসপিরিন|আইবুপ্রোফেন/ },
  { id: "test", en: /blood test|\btests?\b|tested/i, bn: /পরীক্ষা|টেস্ট/ },
  { id: "mosquito", en: /mosquito|\bnets?\b/i, bn: /মশা|মশারি/ },
  {
    id: "standingWater",
    en: /standing water|breed/i,
    bn: /জমা পানি|জমে থাকা পানি/,
  },
  {
    id: "handwash",
    en: /wash(ing)? (your )?hands|hand ?wash|\bsoap\b/i,
    bn: /হাত ধো|সাবান/,
  },
  {
    id: "safeWater",
    en: /safe (drinking )?water|boiled|clean water/i,
    bn: /নিরাপদ পানি|ফোটানো|বিশুদ্ধ পানি/,
  },
  { id: "eat", en: /\beat(ing)?\b|\bfood\b|\bmeals?\b/i, bn: /খাবার|খাওয়া/ },
  { id: "salt", en: /\bsalt/i, bn: /লবণ/ },
  { id: "sugar", en: /\bsugar|sweets?\b/i, bn: /চিনি|মিষ্টি/ },
  {
    id: "active",
    en: /\bwalk|exercise|\bactive|activity|stretch/i,
    bn: /হাঁটা|হাঁটুন|ব্যায়াম|সক্রিয়|স্ট্রেচ/,
  },
  { id: "sleep", en: /\bsleep/i, bn: /ঘুম/ },
  { id: "breastfeed", en: /breastfe/i, bn: /বুকের দুধ/ },
  { id: "zinc", en: /\bzinc/i, bn: /জিংক|জিঙ্ক/ },
  { id: "antibiotic", en: /antibiotic/i, bn: /অ্যান্টিবায়োটিক|এন্টিবায়োটিক/ },
  { id: "vaccine", en: /vaccin/i, bn: /টিকা|ভ্যাকসিন/ },
  { id: "smoke", en: /smok|tobacco/i, bn: /ধূমপান|তামাক|ধোঁয়া|সিগারেট/ },
  { id: "iron", en: /\biron\b|folic/i, bn: /আয়রন|লৌহ|ফলিক/ },
  {
    id: "greens",
    en: /vegetable|green leaves|spinach|\bfruit|lentil|beans/i,
    bn: /শাক|সবজি|ফল|ডাল/,
  },
  {
    id: "screens",
    en: /screen|dark room|quiet room/i,
    bn: /স্ক্রিন|অন্ধকার|মোবাইল/,
  },
  { id: "inhaler", en: /inhaler/i, bn: /ইনহেলার/ },
  { id: "triggers", en: /trigger|\bdust\b|pollen/i, bn: /ধুলা|ধুলো|ট্রিগার/ },
  { id: "cream", en: /\bcream|lotion/i, bn: /ক্রিম|লোশন|মলম/ },
  {
    id: "washClothes",
    en: /bedding|clothes|towels?/i,
    bn: /কাপড়|চাদর|তোয়ালে|গামছা/,
  },
  { id: "alcohol", en: /alcohol/i, bn: /মদ|অ্যালকোহল/ },
  { id: "herbal", en: /herbal/i, bn: /ভেষজ|কবিরাজ/ },
  { id: "urine", en: /urine|urinat/i, bn: /প্রস্রাব/ },
  { id: "bloodPressure", en: /blood pressure/i, bn: /রক্তচাপ|প্রেশার/ },
  {
    id: "warmth",
    en: /\bwarm|\bheat\b|hot water bag/i,
    bn: /গরম সেঁক|সেঁক|উষ্ণ|কুসুম গরম/,
  },
  {
    id: "lifting",
    en: /\blift|bend(ing)? (the |your )?knees|heavy/i,
    bn: /ভারী|তোলা|হাঁটু ভাঁজ/,
  },
  {
    id: "talk",
    en: /\btalk|someone you trust|counsell/i,
    bn: /কথা বলুন|কথা বলা|বিশ্বাস|কাউন্সেলর/,
  },
  { id: "routine", en: /routine|regular times/i, bn: /রুটিন|নিয়মিত সময়/ },
  { id: "breaths", en: /deep breath|slow breath/i, bn: /গভীর শ্বাস|ধীরে শ্বাস/ },
  { id: "honey", en: /honey|lemon|gargle/i, bn: /মধু|লেবু|গার্গল|কুলি/ },
  {
    id: "mealHabits",
    en: /lie down|lying down|smaller meals|spicy|oily|fizzy/i,
    bn: /শুয়ে পড়|ঝাল|তেল|অল্প অল্প|কোমল পানীয়/,
  },
  {
    id: "coolCloth",
    en: /damp cloth|sponge|wipe|light clothes/i,
    bn: /ভেজা কাপড়|মুছে|স্পঞ্জ|হালকা কাপড়/,
  },
  {
    id: "checkup",
    en: /check-?ups?|checked regularly|regular check/i,
    bn: /চেকআপ|চেক-আপ|নিয়মিত পরীক্ষা/,
  },
  { id: "feet", en: /\bfeet\b|\bfoot\b/i, bn: /পায়ের পাতা|পা পরীক্ষা/ },
  { id: "breathing", en: /breath/i, bn: /শ্বাস/ },
  {
    id: "household",
    en: /household|everyone in the (house|family)/i,
    bn: /পরিবারের সবাই|ঘরের সবাই/,
  },
  {
    id: "medicineAsPrescribed",
    en: /as (the |your )?doctor (prescribed|advises)|take (them|it) every day|full course/i,
    bn: /ডাক্তারের পরামর্শ মতো|নিয়মিত ওষুধ|পুরো কোর্স/,
  },
];

const mentions = (text: string, c: Concept) =>
  c.en.test(text) || c.bn.test(text);

/** The advice ideas in one card, worked out once from its English text. */
const CARD_CONCEPTS = new Map<CardId, Concept[]>(
  (Object.keys(CONTENT) as CardId[]).map((id) => [
    id,
    CONCEPTS.filter((c) => c.en.test(CONTENT[id].facts)),
  ]),
);

export const conceptsOf = (id: CardId) =>
  (CARD_CONCEPTS.get(id) ?? []).map((c) => c.id);

/** How many cards share each idea: "rest" is in many cards, "mosquito net" only in dengue's. */
const CARDS_WITH = new Map<string, number>();
for (const list of CARD_CONCEPTS.values())
  for (const c of list) CARDS_WITH.set(c.id, (CARDS_WITH.get(c.id) ?? 0) + 1);
/** An idea found in at most three cards says something about this card in particular. */
const distinctive = (c: Concept) =>
  !c.generic && (CARDS_WITH.get(c.id) ?? 0) <= 3;

/**
 * The cards the answer agrees with: at least two shared ideas, and at least one of them particular to that
 * card (so a headache answer that says "rest and drink water" is not marked as following the fever card).
 */
export function checkSources(answer: string, cards: CardId[]): CardId[] {
  return cards.filter((id) => {
    const shared = (CARD_CONCEPTS.get(id) ?? []).filter((c) =>
      mentions(answer, c),
    );
    return shared.length >= 2 && shared.some(distinctive);
  });
}
