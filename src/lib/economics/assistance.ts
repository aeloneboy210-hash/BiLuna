/**
 * Healthcare financial assistance in Bangladesh: programs BiLuna checked against official or established news sources
 * on 12 Dec 2026. Each one names its sources and their dates. A program BiLuna could not confirm is not listed.
 * Programs change, so the page tells people to confirm before they travel or pay anything.
 * Order: what helps rural and lower-income people first (free care close to home), then targeted help.
 */

export type AssistanceType = "government" | "hospital" | "ngo";
export type Text = { en: string; bn: string };
export type Source = { title: string; url: string; date: string };

export type Program = {
  id: string;
  type: AssistanceType;
  /** Where it runs: everywhere, only some areas, or one city. */
  area: "national" | "some_areas" | "dhaka";
  /** Useful in villages without travelling to a city. */
  rural: boolean;
  name: Text;
  forWho: Text;
  gives: Text;
  apply: Text;
  /** Something to know before going, e.g. supply problems or an old source. */
  caution?: Text;
  sources: Source[];
};

export const CHECKED_ON = "2026-12-12";

export const PROGRAMS: readonly Program[] = [
  {
    id: "community-clinics",
    type: "government",
    area: "national",
    rural: true,
    name: { en: "Community clinics", bn: "কমিউনিটি ক্লিনিক" },
    forWho: {
      en: "Anyone, especially people in villages.",
      bn: "যে কেউ, বিশেষ করে গ্রামের মানুষ।",
    },
    gives: {
      en: "Free basic care and up to 22 kinds of free medicines, close to home. There are more than 14,000 clinics across the country.",
      bn: "বাড়ির কাছে বিনামূল্যে প্রাথমিক চিকিৎসা আর সর্বোচ্চ ২২ ধরনের বিনামূল্যের ওষুধ। সারা দেশে ১৪,০০০-এর বেশি ক্লিনিক আছে।",
    },
    apply: {
      en: "Go to your ward’s community clinic during opening hours. There is no fee.",
      bn: "খোলার সময়ে আপনার ওয়ার্ডের কমিউনিটি ক্লিনিকে যান। কোনো ফি লাগে না।",
    },
    caution: {
      en: "Medicine supply sometimes runs out; in 2026 some clinics reported months without medicines and could only give advice.",
      bn: "মাঝে মাঝে ওষুধ ফুরিয়ে যায়; ২০২৬ সালে কিছু ক্লিনিকে কয়েক মাস ওষুধ ছিল না, শুধু পরামর্শ দেওয়া হয়েছে।",
    },
    sources: [
      {
        title: "BSS: Community clinics start getting over medicine shortage",
        url: "https://www.bssnews.net/news/308417",
        date: "2025-09-04",
      },
      {
        title:
          "Daily Observer: Medicine supply suspended for nine months at Fakirhat clinics",
        url: "https://observerbd.com/news/576883",
        date: "2026-05-19",
      },
    ],
  },
  {
    id: "government-hospitals",
    type: "government",
    area: "national",
    rural: true,
    name: {
      en: "Low fees at government hospitals and Upazila Health Complexes",
      bn: "সরকারি হাসপাতাল ও উপজেলা স্বাস্থ্য কমপ্লেক্সে কম খরচ",
    },
    forWho: { en: "Anyone.", bn: "যে কেউ।" },
    gives: {
      en: "Government fees are very low. For example, Kushtia General Hospital lists Tk 5 for an outpatient or emergency ticket and Tk 10 for admission.",
      bn: "সরকারি ফি খুবই কম। যেমন, কুষ্টিয়া জেনারেল হাসপাতালের তালিকায় বহির্বিভাগ বা জরুরি বিভাগের টিকিট ৫ টাকা আর ভর্তি ১০ টাকা।",
    },
    apply: {
      en: "Buy a ticket at the outpatient counter in the morning. In an emergency, go to the emergency department at any time.",
      bn: "সকালে বহির্বিভাগের কাউন্টার থেকে টিকিট নিন। জরুরি অবস্থায় যেকোনো সময় জরুরি বিভাগে যান।",
    },
    caution: {
      en: "Fees differ between hospitals; the example is one hospital’s list.",
      bn: "হাসপাতালভেদে ফি আলাদা হতে পারে; উদাহরণটি একটি হাসপাতালের তালিকা থেকে।",
    },
    sources: [
      {
        title: "Kushtia General Hospital: service list (official)",
        url: "https://hospital.kushtia.gov.bd/en/site/page/txg7-সেবার-তালিকা",
        date: "",
      },
    ],
  },
  {
    id: "hospital-social-services",
    type: "hospital",
    area: "national",
    rural: false,
    name: {
      en: "Hospital Social Services office (Rogi Kallyan Samity)",
      bn: "হাসপাতাল সমাজসেবা কার্যালয় (রোগী কল্যাণ সমিতি)",
    },
    forWho: {
      en: "Poor and helpless patients treated at a government hospital.",
      bn: "সরকারি হাসপাতালে চিকিৎসাধীন দরিদ্র ও অসহায় রোগী।",
    },
    gives: {
      en: "Help with treatment costs, medicines and other needs during treatment, from the Department of Social Services. In 2021 these offices worked in 528 hospitals.",
      bn: "সমাজসেবা অধিদফতরের মাধ্যমে চিকিৎসার খরচ, ওষুধ ও চিকিৎসাকালীন অন্যান্য প্রয়োজনে সহায়তা। ২০২১ সালে ৫২৮টি হাসপাতালে এই কার্যালয় ছিল।",
    },
    apply: {
      en: "Ask at the hospital’s social services office (সমাজসেবা কার্যালয়), or ask the ward staff to send you there. Bring your hospital papers.",
      bn: "হাসপাতালের সমাজসেবা কার্যালয়ে খোঁজ নিন, অথবা ওয়ার্ডের কর্মীদের সেখানে পাঠাতে বলুন। হাসপাতালের কাগজপত্র সাথে আনুন।",
    },
    sources: [
      {
        title:
          "Hospital Social Services Office, Lalmonirhat: at a glance (official)",
        url: "https://hsso.lalmonirhat.gov.bd/en/site/page/এক-নজরে",
        date: "",
      },
      {
        title: "The Business Standard: Rogi Kallyan Samity, a small lifeline",
        url: "https://www.tbsnews.net/features/panorama/rogi-kallyan-samity-small-lifeline-patients-drowning-medical-expenses-502858",
        date: "2022-09-25",
      },
    ],
  },
  {
    id: "dss-six-diseases",
    type: "government",
    area: "national",
    rural: false,
    name: {
      en: "One-time grant for cancer, kidney disease, liver cirrhosis, stroke paralysis, congenital heart disease or thalassaemia",
      bn: "ক্যান্সার, কিডনি, লিভার সিরোসিস, স্ট্রোকে প্যারালাইজড, জন্মগত হৃদরোগ ও থ্যালাসেমিয়া রোগীর এককালীন অনুদান",
    },
    forWho: {
      en: "Poor and helpless patients with one of these six diseases.",
      bn: "এই ছয়টি রোগের কোনো একটিতে আক্রান্ত দরিদ্র ও অসহায় রোগী।",
    },
    gives: {
      en: "A one-time cash grant from the Department of Social Services. The policy sets Tk 50,000; some payments in 2026 were Tk 1 lakh, so ask the office for the current amount.",
      bn: "সমাজসেবা অধিদফতরের এককালীন আর্থিক অনুদান। নীতিমালায় ৫০,০০০ টাকা; ২০২৬ সালে কোথাও কোথাও ১ লাখ টাকা দেওয়া হয়েছে, তাই বর্তমান পরিমাণ অফিসে জেনে নিন।",
    },
    apply: {
      en: "Submit the application form (2 copies) to your upazila or city social services office, with a specialist doctor’s certificate, attested copies of your NID or birth certificate, and photos. A committee checks applications, which can take time.",
      bn: "আবেদন ফরম (২ কপি) আপনার উপজেলা বা শহর সমাজসেবা কার্যালয়ে জমা দিন, সাথে বিশেষজ্ঞ ডাক্তারের প্রত্যয়নপত্র, জাতীয় পরিচয়পত্র বা জন্মনিবন্ধনের সত্যায়িত কপি ও ছবি। একটি কমিটি আবেদন যাচাই করে, এতে সময় লাগতে পারে।",
    },
    sources: [
      {
        title:
          "Department of Social Services, Bhola: program and how to apply (official)",
        url: "https://dss.bhola.gov.bd/en/site/page/ক্যান্সার,-কিডনি,-লিভার-সিরোসিস,-স্ট্রোকে-প্যারালাইজড,-জন্মগত-হৃদরোগ-এবং-থ্যালাসেমিয়া-আক্রান্ত-রোগীদের-আর্থিক-সহায়তা-কর্মসূচি",
        date: "",
      },
      {
        title: "BSS: 45 patients in Chandpur receive Tk 45 lakh in medical aid",
        url: "https://www.bssnews.net/district/443322",
        date: "2026-11-08",
      },
      {
        title: "BSS: Tk 20.53 crore for medical assistance to 4,107 patients",
        url: "https://www.bssnews.net/news-flash/397178",
        date: "2026-06-18",
      },
    ],
  },
  {
    id: "ssk",
    type: "government",
    area: "some_areas",
    rural: true,
    name: {
      en: "Shasthyo Surokkha Karmasuchi (SSK) health card",
      bn: "স্বাস্থ্য সুরক্ষা কর্মসূচি (এসএসকে) হেলথ কার্ড",
    },
    forWho: {
      en: "Families below the poverty line, only in the upazilas where SSK runs.",
      bn: "দারিদ্র্যসীমার নিচের পরিবার, শুধু যেসব উপজেলায় এসএসকে চালু আছে।",
    },
    gives: {
      en: "A health card. The government pays, so listed treatments are free at the hospital; a 2024 report said 110 diseases were covered.",
      bn: "একটি হেলথ কার্ড। সরকার খরচ দেয়, তাই তালিকাভুক্ত চিকিৎসা হাসপাতালে বিনামূল্যে; ২০২৪ সালের এক প্রতিবেদনে ১১০টি রোগের কথা বলা হয়েছে।",
    },
    apply: {
      en: "Ask your Upazila Health Complex or union parishad whether SSK runs in your area and how to get a card.",
      bn: "আপনার এলাকায় এসএসকে চালু আছে কি না আর কার্ড কীভাবে পাবেন, উপজেলা স্বাস্থ্য কমপ্লেক্স বা ইউনিয়ন পরিষদে জেনে নিন।",
    },
    caution: {
      en: "It runs only in some upazilas.",
      bn: "এটি শুধু কিছু উপজেলায় চালু আছে।",
    },
    sources: [
      {
        title: "Health Economics Unit, Ministry of Health: SSK (official)",
        url: "https://heu.portal.gov.bd/site/page/f6df5299-88eb-4aa2-9297-6a8697654099/-",
        date: "",
      },
      {
        title: "Desh Rupantor: SSK service launched in 8 more areas",
        url: "https://www.deshrupantor.com/519515",
        date: "2024",
      },
    ],
  },
  {
    id: "gonoshasthaya-dialysis",
    type: "ngo",
    area: "dhaka",
    rural: false,
    name: {
      en: "Low-cost dialysis at Gonoshasthaya Nagar Hospital, Dhaka",
      bn: "গণস্বাস্থ্য নগর হাসপাতালে কম খরচে ডায়ালাইসিস, ঢাকা",
    },
    forWho: {
      en: "Kidney patients who need dialysis and cannot afford it.",
      bn: "ডায়ালাইসিস দরকার কিন্তু খরচ বহন করতে পারেন না এমন কিডনি রোগী।",
    },
    gives: {
      en: "Dialysis at a low price for poor patients (a 2023 report said Tk 500 per session), supported by donations and zakat.",
      bn: "দরিদ্র রোগীদের জন্য কম দামে ডায়ালাইসিস (২০২৩ সালের এক প্রতিবেদনে প্রতি সেশন ৫০০ টাকা), অনুদান ও যাকাতের সহায়তায়।",
    },
    apply: {
      en: "Contact Gonoshasthaya Nagar Hospital in Dhaka and ask about the rate for poor patients.",
      bn: "ঢাকার গণস্বাস্থ্য নগর হাসপাতালে যোগাযোগ করে দরিদ্র রোগীদের খরচ জেনে নিন।",
    },
    caution: {
      en: "Prices change; confirm the current rate before you go.",
      bn: "দাম বদলায়; যাওয়ার আগে বর্তমান খরচ জেনে নিন।",
    },
    sources: [
      {
        title:
          "The Daily Star: The ordeal of patients with chronic kidney diseases",
        url: "https://www.thedailystar.net/weekend-read/news/the-ordeal-patients-chronic-kidney-diseases-3226401",
        date: "2023-01-21",
      },
    ],
  },
  {
    id: "thalassaemia-samity",
    type: "ngo",
    area: "dhaka",
    rural: false,
    name: {
      en: "Bangladesh Thalassaemia Samity Hospital, Dhaka",
      bn: "বাংলাদেশ থ্যালাসেমিয়া সমিতি হাসপাতাল, ঢাকা",
    },
    forWho: {
      en: "Thalassaemia patients from poor families.",
      bn: "দরিদ্র পরিবারের থ্যালাসেমিয়া রোগী।",
    },
    gives: {
      en: "Free treatment for some poor patients each year (more than 500 a year in 2022), paid by zakat and donations.",
      bn: "প্রতি বছর কিছু দরিদ্র রোগীর বিনামূল্যে চিকিৎসা (২০২২ সালে বছরে ৫০০-এর বেশি), যাকাত ও অনুদানের অর্থে।",
    },
    apply: {
      en: "Contact the hospital and ask about free treatment.",
      bn: "হাসপাতালে যোগাযোগ করে বিনামূল্যে চিকিৎসার বিষয়ে জেনে নিন।",
    },
    caution: {
      en: "The newest source BiLuna found is from 2022.",
      bn: "বিলুনা যে সবচেয়ে নতুন উৎস পেয়েছে তা ২০২২ সালের।",
    },
    sources: [
      {
        title:
          "The Financial Express: Thalassaemia Hospital seeks donations from zakat fund",
        url: "https://today.thefinancialexpress.com.bd/print/thalassaemia-hospital-seeks-donations-from-zakat-fund-1650477561",
        date: "2022-04-21",
      },
    ],
  },
];

export type AssistanceFilter = "all" | AssistanceType;

/** Programs of one type, or all; the order stays rural and lower-income help first. */
export function filterPrograms(
  list: readonly Program[],
  type: AssistanceFilter,
  villageOnly: boolean,
): Program[] {
  return list.filter(
    (p) => (type === "all" || p.type === type) && (!villageOnly || p.rural),
  );
}
