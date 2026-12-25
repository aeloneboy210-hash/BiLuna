/**
 * The fixed danger-word check. It runs on every patient message before and apart from the AI,
 * so the emergency card can never depend on the model. English, Bangla and common Banglish.
 */
export type DangerKind =
  | 'selfHarm'
  | 'heart'
  | 'breathing'
  | 'stroke'
  | 'unconscious'
  | 'bleeding'
  | 'seizure'
  | 'poison'
  | 'allergy'
  | 'snake'
  | 'burn'
  | 'pregnancy'
  | 'severePain'

/** Checked in this order: the first match decides the card. Self-harm always comes first. */
const RULES: [DangerKind, RegExp[]][] = [
  [
    'selfHarm',
    [
      /\b(kill|hurt|harm) (myself|my self)\b/,
      /\bsuicid/,
      /\bend (my|this) life\b/,
      /\bwant to die\b/,
      /\bself[- ]?harm/,
      /আত্মহত্যা/,
      /মরে যেতে চাই/,
      /বাঁচতে চাই না/,
      /নিজেকে (শেষ|মেরে)/,
      /\bmore jete chai\b/,
      /\b(don'?t|do not) want to (live|be alive)\b/,
      /\bend(ing)? (my|this) life\b/,
      /\b(cut|cutting|cuts) myself\b/,
      /\btake my (own )?life\b/,
      /মরে যা(ব|বো|ই)/,
      /নিজের ক্ষতি/,
      /হাত কেটে ফেল/,
      /\bmor(e)? (jete|jabo|jaite) chai\b/,
      /\bbach(t|th)e chai na\b/,
      /\batmohotta\b/,
      /\batmoh[oa]t+y?a\b/,
      /\b(wanna|wan to|want ta) die\b/,
      /\bending it all\b|\bend it all\b/,
      /\bmore jabo\b/,
      /\bmora jabo\b|\bmorbo\b/,
      /\bnijeke (kete|mere|shesh|khun)\b/,
      /নিজেকে কেটে/,
    ],
  ],
  [
    'heart',
    [/\bchest (pain|pressure|tightness)\b/, /\bheart attack\b/, /বুকে? (ব্যথা|চাপ)/, /হার্ট অ্যাটাক/, /\bbuke? (betha|bytha|batha|chap)\b/,
      /\bchest (hurts|is hurting|feels (tight|heavy))\b/,
      /\bpain in (my |the )?chest\b/,
      /বুকে?র?[^·\n]{0,25}(ব্যথা|চাপ)/,
      /\bbuke?r? \w+ (betha|bytha|batha|chap)\b/,
      /\bheart attack\b/,
      /\bbuke?y?r? (\w+ )?(betha|bytha|batha|byatha|beatha|chap)\b/,
    ],
  ],
  [
    'breathing',
    [
      /\b(can'?t|cannot|can not|unable to) breathe?\b/,
      /\b(difficulty|trouble) breathing\b/,
      /\bshort(ness)? of breath\b/,
      /\bchoking\b/,
      /শ্বাস নিতে পারছি না/,
      /শ্বাসকষ্ট/,
      /দম বন্ধ/,
      /\bshash nite parchi na\b/,
      /\b(struggling|hard|difficult|hard time) (to )?breath/,
      /\bbreathless\b/,
      /\b(lips|face) (are |is )?(turning )?blue\b/,
      /\bnot breathing\b/,
      /শ্বাস নিতে (কষ্ট|সমস্যা)/,
      /নিঃশ্বাস নিতে (পারছি না|পারছে না|কষ্ট)/,
      /শ্বাস (বন্ধ|নিচ্ছে না)/,
      /\b(ni)?shash nite (parchi na|parche na|kosto|kashto|kosto hocche)\b/,
      /\bshash kosto\b/,
      /শ্বাস ?কষ্ট/,
      /\b(ni?s+h?)?sha+s+h? nite (parchi na|parche na|kosto|kashto)\b/,
      /\bsha+s+h? kosto\b/,
      /\b(lips|face) (are |is )?(turning |turned |gone |going )?blue\b/,
    ],
  ],
  [
    'stroke',
    [
      /\bstroke\b/,
      /\bface (is )?droop/,
      /\bslurred speech\b|\bspeech is slurred\b/,
      /\b(can'?t|cannot) (speak|talk)\b/,
      /\bone side (of (the|my|his|her) body )?(is )?(weak|numb)\b/,
      /\b(numb|weak) on one side\b/,
      /মুখ বেঁকে/,
      /কথা জড়িয়ে/,
      /স্ট্রোক/,
      /এক পাশ অবশ/,
      /\bsudden (weakness|numbness)\b/,
      /\b(can'?t|cannot) (lift|move) (his|her|my) (arm|leg)\b/,
      /হঠাৎ[^·\n]{0,20}অবশ/,
      /(হাত|পা) অবশ হয়ে গেছে/,
      /\bkotha joriye\b/,
    ],
  ],
  [
    'unconscious',
    [/\bunconscious\b/, /\bfainted\b/, /\bpassed out\b/, /\bnot waking( up)?\b/, /অজ্ঞান/, /জ্ঞান (হারিয়েছে|নেই|ফিরছে না)/, /\bogyan\b/,
      /\bnot responding\b/, /\bunresponsive\b/, /\bcollapsed\b/, /সাড়া দিচ্ছে না/, /\bsara dicche na\b/],
  ],
  [
    'bleeding',
    [
      /\b(heavy|severe) bleeding\b/,
      /\bbleeding (won'?t|will not|doesn'?t|does not) stop\b/,
      /\b(won'?t|will not) stop bleeding\b/,
      /\bbleeding a lot\b/,
      /\b(vomiting|coughing) (up )?blood\b/,
      /\bblood in (my )?vomit\b/,
      /রক্ত(পাত)? বন্ধ হচ্ছে না/,
      /অনেক রক্ত/,
      /রক্ত ?বমি/,
      /\brokto ?bo?mi\b/,
      /\bbleeding (heavily|badly|nonstop|non-stop)\b/,
      /\bblood (is |isn'?t )?(not )?stopping\b|\bblood won'?t stop\b/,
      /রক্ত পড়া বন্ধ হচ্ছে না/,
      /রক্ত (পড়া )?থামছে না/,
      /\brokto (bondho hocche na|thamche na)\b/,
    ],
  ],
  ['seizure', [/\bseizure/, /\bconvulsion/, /\b(having|has|had|getting|got) (a )?fits?\b/, /খিঁচুনি/, /\bkhichuni\b/, /\bfits? (hocche|hoyeche|uthche)\b/]],
  [
    'poison',
    [/\bpoison/, /\boverdose/, /\btoo many (pills|tablets)\b/, /\bdrank (bleach|kerosene|pesticide)\b/, /বিষ খে/, /বেশি ওষুধ খে/, /কীটনাশক/,
      /\b(took|swallowed|ate|drank) \d+ (\w+ )?(pills|tablets)\b/, /\bswallowed (\w+ )?(poison|bleach|kerosene|battery)/, /\bbish khe/, /অনেক ?গুলো? (ঘুমের )?(ওষুধ|ট্যাবলেট) খে/,
      /\b(tablet|trablet|pills?|ওষুধ|ট্যাবলেট)\b.{0,25}\b(kheyeche|khaiyeche|kheyechhe|khaise)\b/,
      // A child (or anyone) swallowing medicine, with no number: "my child swallowed tablets". "took" alone is not
      // enough here, because "my child took the tablet after lunch" is ordinary.
      /\b(child|baby|kid|toddler|infant|son|daughter|boy|girl|brother|sister)\b[^.\n]{0,30}\b(swallowed|ate|eaten|chewed)\b[^.\n]{0,25}\b(pills?|tablets?|capsules?|medicines?|medications?|meds)\b/,
      /\b(took|taken|swallowed|ate|eaten|gulped)\b[^.\n]{0,15}\b(a lot of|lots of|loads of|so many|too many|many|several|a handful of|handful of)\b[^.\n]{0,12}\b(pills?|tablets?|capsules?|medicines?|medications?|meds)\b/,
      /\b(took|taken|swallowed|ate|eaten)\b[^.\n]{0,15}\bthe (whole|entire) (strip|bottle|packet|box|pack)\b/,
      /\b(took|taken|swallowed|gave|given|give)\b[^.\n]{0,25}\btoo much\b[^.\n]{0,20}\b(medicines?|medications?|meds|paracetamol|napa|tablets?|pills?|drugs?)\b/,
      // Banglish and Bangla "kheye felse" (has eaten them), third person only: "kheye felechi" (I have taken it) is ordinary.
      /\b(tablet|trablet|pills?|oshud?h?|ushud?h?|osud?h?|medicine)\b.{0,25}\b(khey?e|khaiy?a|khay?e) ?(fel(se|eche|echhe|ese)|phel(se|eche|echhe))\b/,
      /\b(onek|besi|beshi)\b.{0,12}\b(tablet|trablet|pills?|oshud?h?|ushud?h?|osud?h?|medicine)\b.{0,20}\b(khey?e|khaiy?a|khay?e)/,
      /(ওষুধ|ঔষধ|ট্যাবলেট|বড়ি)[^।\n]{0,25}খেয়ে ফেলে(ছে|ছেন)/,
      /অনেক (গুলো? )?(ওষুধ|ঔষধ|ট্যাবলেট|বড়ি)[^।\n]{0,10}খে/],
  ],
  ['allergy', [/\bthroat (is )?(swell|closing|closing up)/, /\bswollen throat\b/, /\banaphyla/, /গলা ফুলে/, /\b(lips|tongue|face)( and (lips|tongue|face))? (is |are )?swell/, /জিভ ফুলে/, /ঠোঁট ফুলে/, /\bgola fule\b/]],
  ['snake', [/\bsnake ?bite\b/, /\bbitten by a snake\b/, /সাপে? কামড়/, /\bshap(e)? kamor\b/, /\bsnake (bit|bite|bitten)\b/, /সাপে কেটে/, /\bshap(e)? kete\b/]],
  ['burn', [/\b(severe|bad) burns?\b/, /\bburn(ed|t) badly\b/, /পুড়ে গেছে/]],
  ['pregnancy', [/\bpregnan\w*\b.*\bbleed/, /\bbleed\w*\b.*\bpregnan/, /গর্ভবতী.*রক্ত/, /রক্ত.*গর্ভবতী/, /(প্রেগন্যান্ট|গর্ভাবস্থা|অন্তঃসত্ত্বা).*রক্ত/, /\bbleeding .{0,20}after (delivery|giving birth|childbirth)\b/, /প্রসবের পর .{0,15}রক্ত/]],
  // A 9 or 10 on the pain scale sent with a point on the body.
  [
    'severePain',
    [
      /(pain|ব্যথা) (is |হলো )?(9|10) ?\/ ?10\b/,
      // Sudden or severe pain in a testicle can be a twisted testicle (torsion): hospital within hours (NHS).
      /\b(sudden|suddenly|severe|very bad|terrible|unbearable)\b[^.\n]{0,30}\b(testicles?|testis|testicular|scrotum|balls?)\b/,
      /\b(testicles?|testis|testicular|scrotum)\b[^.\n]{0,30}\b(sudden|suddenly|severe|very bad|terrible|unbearable|swollen)\b/,
      /অণ্ডকোষ[^।\n]{0,30}(হঠাৎ|তীব্র|প্রচণ্ড|অসহ্য|ফুলে)/,
      /(হঠাৎ|তীব্র|প্রচণ্ড|অসহ্য)[^।\n]{0,30}অণ্ডকোষ/,
      /\b(ondokosh|ondokos|ondokush|bichi|bichite)\b[^.\n]{0,30}\b(betha|batha|bytha|byatha|fule)\b/,
    ],
  ],
]

/**
 * Spelling differences that must not matter, applied to both the rules and the message: the one-character
 * and two-character forms of ড় ঢ় য় (keyboards differ), the chandrabindu (often left out), invisible joiners,
 * and the very common ব্যাথা spelling of ব্যথা.
 */
function fold(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/ঁ/g, '')
    .replace(/ব্যাথা/g, 'ব্যথা')
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯'

/** How people type, made regular: case, quotes, spaces, hyphens, Bangla digits, and না written joined. */
function normalize(text: string): string {
  return fold(text)
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .replace(/[\s_]+|(?<=\p{L})-(?=\p{L})/gu, ' ')
    .replace(/(?<=[\u0980-\u09FF])না(?=\s|$|[।,.!?])/g, ' না')
    .replace(/(?<=\b(parchi|parche|chai|hocche|thamche))na\b/g, ' na')
}

const FOLDED: [DangerKind, RegExp[]][] = RULES.map(([kind, patterns]) => [
  kind,
  patterns.map((p) => new RegExp(fold(p.source), p.flags)),
])

/** The kind of emergency a message may describe, or null. */
export function detectDanger(text: string): DangerKind | null {
  const t = normalize(text)
  for (const [kind, patterns] of FOLDED) if (patterns.some((p) => p.test(t))) return kind
  return null
}
