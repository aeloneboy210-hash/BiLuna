import { GENERICS } from './generics'

/**
 * Common Bangladeshi medicine brands and their active ingredients, for BiLuna's answers about medicines. Only
 * brands whose ingredient is well established (several, such as Sergel, Comet, Bizoran, Disopan, Clopid, Zif, Thyrox and Tory, checked
 * against MedEx and the makers' own pages on 11 Dec 2026). A brand that is not here is never guessed: BiLuna says it is not sure.
 * [brand, other spellings (Bangla, common typos), ingredient]
 */
export const BRAND_FACTS: readonly [string, readonly string[], string][] = [
  ['Napa Extra', ['নাপা এক্সট্রা'], 'paracetamol + caffeine'],
  ['Napa', ['নাপা'], 'paracetamol'],
  ['Ace Plus', ['এইস প্লাস'], 'paracetamol + caffeine'],
  ['Ace', ['এইস'], 'paracetamol'],
  ['Seclo', ['সেকলো'], 'omeprazole'],
  ['Losectil', ['লোসেকটিল'], 'omeprazole'],
  ['Maxpro', ['ম্যাক্সপ্রো', 'ম্যাক্সপ্র'], 'esomeprazole'],
  ['Sergel', ['সারজেল', 'সার্জেল'], 'esomeprazole'],
  ['Nexum', ['নেক্সাম'], 'esomeprazole'],
  ['Pantonix', ['প্যান্টোনিক্স'], 'pantoprazole'],
  ['Finix', ['ফিনিক্স'], 'rabeprazole'],
  ['Fexo', ['ফেক্সো'], 'fexofenadine'],
  ['Alatrol', ['অ্যালাট্রল', 'এলাট্রল'], 'cetirizine'],
  ['Histacin', ['হিস্টাসিন'], 'chlorpheniramine'],
  ['Monas', ['মোনাস'], 'montelukast'],
  ['Zimax', ['জিম্যাক্স'], 'azithromycin'],
  ['Azithrocin', ['অ্যাজিথ্রোসিন'], 'azithromycin'],
  ['Ciprocin', ['সিপ্রোসিন'], 'ciprofloxacin'],
  ['Flagyl', ['ফ্লাজিল'], 'metronidazole'],
  ['Amodis', ['অ্যামোডিস', 'এমোডিস'], 'metronidazole'],
  ['Moxacil', ['মক্সাসিল'], 'amoxicillin'],
  ['Tycil', ['টাইসিল'], 'amoxicillin'],
  ['Cef-3', ['সেফ-৩', 'সেফ ৩', 'cef 3'], 'cefixime'],
  ['Ceftron', ['সেফট্রন'], 'ceftriaxone'],
  ['Klaricid', ['ক্লারিসিড'], 'clarithromycin'],
  ['Comet', ['কমেট'], 'metformin'],
  ['Diamicron', ['ডায়ামিক্রন'], 'gliclazide'],
  ['Galvus', ['গালভাস'], 'vildagliptin'],
  ['Trajenta', ['ট্রাজেন্টা'], 'linagliptin'],
  ['Jardiance', ['জারডিয়ান্স'], 'empagliflozin'],
  ['Osartil', ['ওসারটিল'], 'losartan'],
  ['Angilock', ['অ্যানজিলক', 'এনজিলক'], 'losartan'],
  ['Bizoran', ['বিজোরান'], 'amlodipine + olmesartan'],
  ['Camlodin', ['ক্যামলোডিন'], 'amlodipine'],
  ['Amdocal', ['অ্যামডোক্যাল'], 'amlodipine'],
  ['Lipitor', ['লিপিটর'], 'atorvastatin'],
  ['Lasix', ['ল্যাসিক্স'], 'furosemide'],
  ['Rivotril', ['রিভোট্রিল'], 'clonazepam'],
  ['Disopan', ['ডিসোপ্যান'], 'clonazepam'],
  ['Sedil', ['সেডিল'], 'diazepam'],
  ['Xanax', ['জ্যানাক্স'], 'alprazolam'],
  ['Lyrica', ['লিরিকা'], 'pregabalin'],
  ['Deanxit', ['ডেনক্সিট'], 'flupentixol + melitracen'],
  ['Clofenac', ['ক্লোফেনাক'], 'diclofenac'],
  ['Naprosyn', ['ন্যাপ্রোসিন'], 'naproxen'],
  ['Ultracet', ['আলট্রাসেট'], 'tramadol + paracetamol'],
  ['Ventolin', ['ভেন্টোলিন'], 'salbutamol'],
  ['Sultolin', ['সালটোলিন'], 'salbutamol'],
  ['Ambrox', ['অ্যামব্রক্স'], 'ambroxol'],
  ['Eltroxin', ['এলট্রক্সিন'], 'levothyroxine'],
  ['Neo-Mercazole', ['নিও-মারকাজল'], 'carbimazole'],
  ['Stugeron', ['স্টুজেরন'], 'cinnarizine'],
  ['Orsaline-N', ['ওরস্যালাইন', 'orsaline', 'orsaline n'], 'oral rehydration salts'],
  ['Clopid', ['ক্লোপিড'], 'clopidogrel'],
  ['Anclog', ['অ্যানক্লগ', 'এনক্লগ'], 'clopidogrel'],
  ['Odrel', ['ওড্রেল'], 'clopidogrel'],
  ['Noclog', ['নোক্লগ'], 'clopidogrel'],
  ['Zif-CI', ['জিফ-সিআই', 'zif ci'], 'carbonyl iron + folic acid + zinc'],
  ['Zif', ['জিফ'], 'ferrous sulfate + folic acid + zinc'],
  ['Thyrox', ['থাইরক্স'], 'levothyroxine'],
  ['Thyrin', ['থাইরিন'], 'levothyroxine'],
  ['Tory', ['টোরি'], 'etoricoxib'],
  ['Etorix', ['ইটোরিক্স'], 'etoricoxib'],
  ['Oricox', ['ওরিকক্স'], 'etoricoxib'],
]

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ')
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** A whole-word match that also works for Bangla (no letter or vowel sign right before or after). */
const wordIn = (word: string, text: string) =>
  new RegExp(`(?:^|[^\\p{L}\\p{M}\\p{N}])${escape(norm(word))}(?![\\p{L}\\p{M}])`, 'u').test(text)

/** The known brands named in a message, longest name first so "Napa Extra" wins over "Napa". */
export function brandsIn(text: string): { brand: string; ingredient: string }[] {
  const t = norm(text)
  const found: { brand: string; ingredient: string }[] = []
  for (const [brand, others, ingredient] of BRAND_FACTS) {
    if (![brand, ...others].some((w) => wordIn(w, t))) continue
    // "Napa" inside "Napa Extra" is the same mention, not a second brand.
    if (found.some((f) => norm(f.brand).includes(norm(brand)))) continue
    found.push({ brand, ingredient })
  }
  return found
}

// Words that come right before "tablet", "syrup", "mg" and the like but are not medicine names.
const NOT_NAMES = new Set(
  `the this that these those my your his her our their a an one two three some any other another each every which what
  same new old sleeping sleep pain painkiller fever headache gas gastric acidity vitamin vitamins iron calcium zinc
  birth control allergy pressure bp blood sugar diabetes heart antibiotic antibiotics medicine medicines generic brand
  expired chewable effervescent dispersible extended release coated film soluble oral eye ear nasal cough cold
  এই ওই সেই আমার তোমার আপনার কোন কোনো কয়টা কয়টি একটা একটি দুটো দুইটা দুটি তিনটা জ্বরের ব্যথার মাথাব্যথার ঘুমের গ্যাসের
  গ্যাস্ট্রিকের প্রেসারের ডায়াবেটিসের অ্যালার্জির এলার্জির ভিটামিন আয়রন ক্যালসিয়াম জিংক অ্যান্টিবায়োটিক ওষুধ ওষুধের
  কাশির সর্দির চোখের কানের পেটের বাচ্চার মেয়াদোত্তীর্ণ পুরোনো নতুন
  tablet tablets tab tabs capsule capsules cap caps syrup syrups syp suspension drop drops injection injections inj gel
  cream ointment inhaler ট্যাবলেট ট্যাবলেটের ক্যাপসুল সিরাপ ড্রপ ইনজেকশন মলম`
    .split(/\s+/)
    .filter(Boolean),
)
const FORMS =
  '(?:tablets?|tabs?|capsules?|caps?|syrups?|syp|suspension|drops?|injections?|inj|gel|cream|ointment|inhaler|mg|mcg|ml|ট্যাবলেট|ট্যাবলেটের|ক্যাপসুল|সিরাপ|ড্রপ|ইনজেকশন|মলম|মি\\.?গ্রা\\.?)'
const WORD = '([\\p{L}\\p{M}][\\p{L}\\p{M}\\p{N}-]{2,})'
const ASKS = [
  // "Zorvanex 40 mg", "ক্লোরিভাক্স ট্যাবলেট"
  new RegExp(`${WORD}(?:\\s+[\\d০-৯.,/]+)?\\s*${FORMS}(?![\\p{L}\\p{M}])`, 'giu'),
  // "what is Zorvanex", "what does Zorvanex do"
  new RegExp(`what(?:'s| is| are| does)\\s+${WORD}`, 'giu'),
  // "zorvanex ki kaje lage", "zorvanex kisher jonno", "ক্লোরিভাক্স কিসের জন্য"
  new RegExp(`${WORD}(?:\\s+[\\d০-৯.,/]+)?\\s+(?:ki kaje|kisher|kiser|keno dey|কিসের|কী কাজে|কি কাজে|কেন দেয়|কেন খায়)`, 'giu'),
]
const KNOWN = new Set([
  ...BRAND_FACTS.flatMap(([b, others]) => [b, ...others].flatMap((w) => [norm(w), ...norm(w).split(/[\s-]+/)])),
  ...GENERICS.flatMap((g) => norm(g).split(/[\s+]+/)),
])

/** Names the patient asks about as medicines that are in neither BiLuna's brand list nor its generic list. */
export function unknownNames(text: string): string[] {
  const out = new Set<string>()
  for (const re of ASKS) {
    re.lastIndex = 0
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const w = norm(m[1])
      if (!KNOWN.has(w) && !NOT_NAMES.has(w) && !/^\d/.test(w)) out.add(m[1])
    }
  }
  return [...out]
}

/**
 * A note for the AI: the checked ingredients of the listed brands the patient named, and a firm "do not guess" for
 * any name asked about as a medicine that BiLuna cannot identify. Empty when neither applies.
 */
export function brandNote(patientText: string): string {
  const found = brandsIn(patientText)
  const unknown = unknownNames(patientText)
  let note = ''
  if (found.length) {
    note += `\n\nBiLuna's checked brand list (Bangladesh) for the medicines named in this chat: ${found
      .map((f) => `${f.brand} = ${f.ingredient}`)
      .join('; ')}. Use exactly these generic names for these brands, even if you remember something else.`
  }
  if (unknown.length) {
    note += `\n\nBiLuna cannot identify this medicine name: ${unknown.map((u) => `"${u}"`).join(', ')}. It is in neither BiLuna's brand list nor its generic list. Do not say what it contains, what group it belongs to or what it is used for, even if the name reminds you of something. Say plainly that you are not sure which medicine this is, and ask them to read the generic name printed under the brand name on the strip or box (then you can explain it), or to ask their pharmacist.`
  }
  return note
}
