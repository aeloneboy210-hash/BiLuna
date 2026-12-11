/**
 * Common Bangladeshi medicine brands and their active ingredients, for BiLuna's answers about medicines. Only
 * brands whose ingredient is well established (several checked against MedEx and the makers' own pages on
 * 11 Dec 2026). A brand that is not here is never guessed: BiLuna says it is not sure.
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

/** A note for the AI with the checked ingredients of the brands the patient named. Empty when none. */
export function brandNote(patientText: string): string {
  const found = brandsIn(patientText)
  if (!found.length) return ''
  return `\n\nBiLuna's checked brand list (Bangladesh) for the medicines named in this chat: ${found
    .map((f) => `${f.brand} = ${f.ingredient}`)
    .join('; ')}. Use exactly these generic names for these brands, even if you remember something else.`
}
