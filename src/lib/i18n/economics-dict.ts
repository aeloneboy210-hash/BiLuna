/** Words for BiLuna Economics: prices, my health expenses, financial help, and the owner's BiLuna finances page. */

export const economicsEn = {
  title: "BiLuna Economics",
  intro:
    "See medicine prices with where each one comes from, keep track of what your health care costs, and find help paying for treatment.",
  tabs: {
    prices: "Prices",
    expenses: "My health expenses",
    help: "Financial help",
  },
  later:
    "Coming later, with hospital partners: confirmed prices for tests and hospital stays, and cost insights for hospitals and organizations.",
  prices: {
    intro:
      "Type a medicine name. Each price shows where it comes from and when. BiLuna never mixes them into one number.",
    label: "Medicine name",
    placeholder: "e.g. Napa 500",
    search: "Show prices",
    searching: "Looking…",
    none: 'No prices found for this name. Try a shorter name, like "Napa".',
    failed: "Prices could not be loaded. Please try again.",
    kinds: {
      confirmed: {
        title: "Prices from BiLuna pharmacies",
        note: "Each pharmacy sets and updates its own price. Confirm with the pharmacy before you go.",
      },
      printed: {
        title: "Printed pack price (MRP)",
        note: "The maximum retail price printed on the pack, as seen on an online pharmacy listing.",
      },
      reported: {
        title: "What BiLuna users paid",
        note: "Typical price per tablet or unit, from purchases at least 3 BiLuna users recorded in the last 12 months. Not checked.",
      },
    },
    inStock: "In stock",
    outOfStock: "Not in stock now",
    typical: "Typical {p} per unit",
    range: "from {low} to {high}",
    people: "{n} users",
    source: "Source: {s}",
    updated: "Updated {date}",
    seen: "Seen {date}",
    lastYear: "Last 12 months",
    call: "Call",
    notRanked:
      'Pharmacies are listed by area and name, never by "best" or "cheapest".',
    billNote:
      "Prices change, and the final bill can be different. BiLuna does not guarantee any price.",
  },
  expenses: {
    intro:
      "Write down what you spend on health care to see your monthly totals. Only you can see this.",
    addTitle: "Add an expense",
    day: "Date",
    kind: "What for",
    kinds: {
      doctor: "Doctor’s fee",
      test: "Tests",
      hospital: "Hospital stay",
      transport: "Travel to care",
      other: "Other care",
      medicine: "Medicines",
    },
    amount: "Amount (taka)",
    note: "Note (optional)",
    notePlaceholder: "e.g. Blood test at Upazila Health Complex",
    add: "Add",
    adding: "Adding…",
    medicineNote:
      "Medicines are added from your purchase records in BiLuna Medicine, so you don’t type them twice.",
    thisMonth: "This month",
    months: "Month by month",
    none: "No expenses yet.",
    recent: "Recent expenses",
    total: "Total",
    delete: "Delete",
    deleteConfirm: "Delete this expense?",
    deleteFailed: "Could not delete. Please try again.",
    notAdvice:
      "This is your own record to help you plan. It is not financial advice.",
    budget: {
      title: "Monthly budget",
      label: "How much can you spend on health care each month? (taka)",
      save: "Save budget",
      saved: "Saved",
      failed: "Please type an amount in taka, like 3000.",
      clearHint: "Leave the box empty and save to remove the budget.",
      spent: "{spent} of {budget} spent this month",
      left: "{left} left",
      over: "Over budget by {over}",
      none: "No budget set.",
    },
    errors: {
      badDay: "Please choose a date up to today.",
      badKind: "Please choose what it was for.",
      badAmount: "Please type an amount in taka, like 500.",
      limit: "You added many expenses today. Please try again tomorrow.",
      tooMany: "Your list is full. Delete some old expenses first.",
      failed: "Could not add. Please try again.",
    },
  },
  help: {
    intro:
      "Government, hospital and charity help with the cost of treatment in Bangladesh. Help you can get close to home is listed first.",
    warning:
      "Programs change. Call or visit to confirm before you travel. BiLuna is not part of these programs and cannot apply for you.",
    noFee:
      "Never pay anyone who promises to get you a grant. Applying to these programs is free.",
    filters: {
      all: "All",
      government: "Government",
      hospital: "Hospital help",
      ngo: "Charity and low-cost",
    },
    village: "Only help I can get without going to a big city",
    forWho: "For",
    gives: "What it gives",
    apply: "How to get it",
    caution: "Good to know",
    sources: "Sources",
    checked: "BiLuna checked this on {date}.",
    noDate: "official page",
    areas: {
      national: "Across Bangladesh",
      some_areas: "Only some areas",
      dhaka: "Dhaka",
    },
    types: {
      government: "Government",
      hospital: "Hospital help",
      ngo: "Charity / low-cost",
    },
    none: 'Nothing matches. Try "All".',
  },
  finances: {
    link: "BiLuna finances",
    title: "BiLuna finances",
    intro:
      "Money in and out of BiLuna, and how much of the free AI allowance patients use. Only you can see this page.",
    ledger: {
      title: "Money in and out",
      day: "Date",
      direction: "In or out",
      in: "Money in",
      out: "Money out",
      category: "Category",
      categories: {
        donation: "Donation",
        grant: "Grant",
        prize: "Prize",
        service: "Service income",
        hosting: "Hosting",
        ai: "AI service",
        domain: "Domain name",
        other: "Other",
      },
      amount: "Amount (taka)",
      note: "Note",
      save: "Add to record",
      saving: "Saving…",
      bad: "Please fill in the date, amount and category.",
      failed:
        "Could not save. Your two-step sign-in may have ended; sign in again.",
      none: "Nothing recorded yet. BiLuna runs on free plans, so it costs ৳ 0 today.",
      delete: "Remove",
      deleteConfirm:
        "Remove this entry? The audit log keeps a record that it was removed.",
    },
    months: {
      title: "Monthly report",
      month: "Month",
      in: "In",
      out: "Out",
      balance: "Balance",
    },
    usage: {
      title: "Free AI allowance used",
      intro:
        "How many people used BiLuna’s AI each day and how many messages they sent. Totals only, never who.",
      allowance: "Each person can send up to {n} AI messages a day, free.",
      day: "Day",
      people: "People",
      messages: "Messages",
      none: "No AI use in the last 14 days.",
    },
    plans: {
      title: "What keeps BiLuna free",
      items: [
        "Website and server: Vercel Hobby (free plan)",
        "Database and sign-in: Supabase Free",
        "AI: Gemma on Cloudflare Workers AI (free daily allowance)",
        "Maps, encyclopedia and research papers: OpenStreetMap, Wikipedia and OpenAlex (free public services)",
      ],
      rule: "BiLuna never adds a paid plan or a payment card without your decision.",
    },
  },
};

export type EconomicsDict = typeof economicsEn;

export const economicsBn: EconomicsDict = {
  title: "বিলুনা ইকোনমিক্স",
  intro:
    "প্রতিটি দাম কোথা থেকে এসেছে তা দেখে ওষুধের দাম জানুন, আপনার স্বাস্থ্যসেবার খরচের হিসাব রাখুন, আর চিকিৎসার খরচে সাহায্য খুঁজুন।",
  tabs: { prices: "দাম", expenses: "আমার স্বাস্থ্য খরচ", help: "আর্থিক সাহায্য" },
  later:
    "পরে আসবে, হাসপাতালের সাথে অংশীদারিত্বে: টেস্ট ও হাসপাতালে থাকার নিশ্চিত দাম, এবং হাসপাতাল ও প্রতিষ্ঠানের জন্য খরচের বিশ্লেষণ।",
  prices: {
    intro:
      "ওষুধের নাম লিখুন। প্রতিটি দামের সাথে লেখা থাকবে তা কোথা থেকে আর কবে। বিলুনা কখনো সবগুলো মিলিয়ে একটি সংখ্যা বানায় না।",
    label: "ওষুধের নাম",
    placeholder: "যেমন: নাপা ৫০০ / Napa 500",
    search: "দাম দেখুন",
    searching: "খোঁজা হচ্ছে…",
    none: 'এই নামে কোনো দাম পাওয়া যায়নি। ছোট নাম দিয়ে দেখুন, যেমন "Napa"।',
    failed: "দাম আনা যায়নি। আবার চেষ্টা করুন।",
    kinds: {
      confirmed: {
        title: "বিলুনার ফার্মেসির দাম",
        note: "প্রতিটি ফার্মেসি নিজের দাম ঠিক ও হালনাগাদ করে। যাওয়ার আগে ফার্মেসি থেকে নিশ্চিত হয়ে নিন।",
      },
      printed: {
        title: "প্যাকেটে ছাপা দাম (এমআরপি)",
        note: "প্যাকেটে ছাপা সর্বোচ্চ খুচরা মূল্য, একটি অনলাইন ফার্মেসির তালিকায় যেমন দেখা গেছে।",
      },
      reported: {
        title: "বিলুনা ব্যবহারকারীরা যা দিয়েছেন",
        note: "গত ১২ মাসে অন্তত ৩ জন বিলুনা ব্যবহারকারীর লেখা কেনাকাটা থেকে প্রতি ট্যাবলেট বা ইউনিটের সাধারণ দাম। যাচাই করা নয়।",
      },
    },
    inStock: "স্টকে আছে",
    outOfStock: "এখন স্টকে নেই",
    typical: "সাধারণত প্রতি ইউনিট {p}",
    range: "{low} থেকে {high}",
    people: "{n} জন ব্যবহারকারী",
    source: "উৎস: {s}",
    updated: "হালনাগাদ: {date}",
    seen: "দেখা হয়েছে: {date}",
    lastYear: "গত ১২ মাস",
    call: "কল করুন",
    notRanked:
      'ফার্মেসিগুলো এলাকা ও নাম অনুযায়ী সাজানো, কখনো "সেরা" বা "সবচেয়ে সস্তা" অনুযায়ী নয়।',
    billNote:
      "দাম বদলায়, আর চূড়ান্ত বিল আলাদা হতে পারে। বিলুনা কোনো দামের নিশ্চয়তা দেয় না।",
  },
  expenses: {
    intro:
      "স্বাস্থ্যসেবায় যা খরচ করেন তা লিখে রাখুন, মাসিক মোট দেখতে পাবেন। শুধু আপনি এটি দেখতে পারবেন।",
    addTitle: "খরচ যোগ করুন",
    day: "তারিখ",
    kind: "কিসের জন্য",
    kinds: {
      doctor: "ডাক্তারের ফি",
      test: "পরীক্ষা",
      hospital: "হাসপাতালে থাকা",
      transport: "চিকিৎসার জন্য যাতায়াত",
      other: "অন্যান্য চিকিৎসা",
      medicine: "ওষুধ",
    },
    amount: "পরিমাণ (টাকা)",
    note: "নোট (ইচ্ছা হলে)",
    notePlaceholder: "যেমন: উপজেলা স্বাস্থ্য কমপ্লেক্সে রক্ত পরীক্ষা",
    add: "যোগ করুন",
    adding: "যোগ হচ্ছে…",
    medicineNote:
      "ওষুধের খরচ বিলুনা মেডিসিনে আপনার কেনাকাটার হিসাব থেকে আসে, তাই দুবার লিখতে হয় না।",
    thisMonth: "এই মাস",
    months: "মাস অনুযায়ী",
    none: "এখনো কোনো খরচ নেই।",
    recent: "সাম্প্রতিক খরচ",
    total: "মোট",
    delete: "মুছুন",
    deleteConfirm: "এই খরচটি মুছবেন?",
    deleteFailed: "মোছা যায়নি। আবার চেষ্টা করুন।",
    notAdvice:
      "এটি পরিকল্পনায় সাহায্যের জন্য আপনার নিজের হিসাব। এটি আর্থিক পরামর্শ নয়।",
    budget: {
      title: "মাসিক বাজেট",
      label: "প্রতি মাসে স্বাস্থ্যসেবায় কত খরচ করতে পারবেন? (টাকা)",
      save: "বাজেট রাখুন",
      saved: "রাখা হয়েছে",
      failed: "টাকার পরিমাণ লিখুন, যেমন ৩০০০।",
      clearHint: "বাজেট সরাতে ঘরটি খালি রেখে রাখুন চাপুন।",
      spent: "এই মাসে {budget} এর মধ্যে {spent} খরচ হয়েছে",
      left: "{left} বাকি",
      over: "বাজেটের চেয়ে {over} বেশি",
      none: "কোনো বাজেট ঠিক করা নেই।",
    },
    errors: {
      badDay: "আজ পর্যন্ত একটি তারিখ বেছে নিন।",
      badKind: "কিসের জন্য খরচ তা বেছে নিন।",
      badAmount: "টাকার পরিমাণ লিখুন, যেমন ৫০০।",
      limit: "আজ আপনি অনেক খরচ যোগ করেছেন। আগামীকাল আবার চেষ্টা করুন।",
      tooMany: "আপনার তালিকা ভরে গেছে। আগে কিছু পুরোনো খরচ মুছুন।",
      failed: "যোগ করা যায়নি। আবার চেষ্টা করুন।",
    },
  },
  help: {
    intro:
      "বাংলাদেশে চিকিৎসার খরচে সরকারি, হাসপাতাল ও দাতব্য সাহায্য। বাড়ির কাছে পাওয়া যায় এমন সাহায্য আগে দেখানো হয়েছে।",
    warning:
      "কর্মসূচি বদলায়। যাওয়ার আগে ফোন করে বা গিয়ে নিশ্চিত হয়ে নিন। বিলুনা এসব কর্মসূচির অংশ নয় এবং আপনার হয়ে আবেদন করতে পারে না।",
    noFee:
      "অনুদান পাইয়ে দেওয়ার কথা বলে কেউ টাকা চাইলে কখনো দেবেন না। এসব কর্মসূচিতে আবেদন বিনামূল্যে।",
    filters: {
      all: "সব",
      government: "সরকারি",
      hospital: "হাসপাতালের সাহায্য",
      ngo: "দাতব্য ও কম খরচ",
    },
    village: "শুধু যে সাহায্য বড় শহরে না গিয়েও পাওয়া যায়",
    forWho: "কাদের জন্য",
    gives: "কী পাওয়া যায়",
    apply: "কীভাবে পাবেন",
    caution: "জেনে রাখুন",
    sources: "উৎস",
    checked: "বিলুনা এটি যাচাই করেছে {date} তারিখে।",
    noDate: "সরকারি পাতা",
    areas: {
      national: "সারা বাংলাদেশে",
      some_areas: "শুধু কিছু এলাকায়",
      dhaka: "ঢাকা",
    },
    types: {
      government: "সরকারি",
      hospital: "হাসপাতালের সাহায্য",
      ngo: "দাতব্য / কম খরচ",
    },
    none: 'কিছু মেলেনি। "সব" বেছে দেখুন।',
  },
  finances: {
    link: "বিলুনার আর্থিক হিসাব",
    title: "বিলুনার আর্থিক হিসাব",
    intro:
      "বিলুনার আয় ও ব্যয়, আর রোগীরা বিনামূল্যের এআই সুবিধা কতটা ব্যবহার করছেন। এই পাতা শুধু আপনি দেখতে পারেন।",
    ledger: {
      title: "আয় ও ব্যয়",
      day: "তারিখ",
      direction: "আয় না ব্যয়",
      in: "আয়",
      out: "ব্যয়",
      category: "ধরন",
      categories: {
        donation: "অনুদান",
        grant: "অনুদান (গ্রান্ট)",
        prize: "পুরস্কার",
        service: "সেবা থেকে আয়",
        hosting: "হোস্টিং",
        ai: "এআই সেবা",
        domain: "ডোমেইন নাম",
        other: "অন্যান্য",
      },
      amount: "পরিমাণ (টাকা)",
      note: "নোট",
      save: "হিসাবে যোগ করুন",
      saving: "রাখা হচ্ছে…",
      bad: "তারিখ, পরিমাণ ও ধরন পূরণ করুন।",
      failed:
        "রাখা যায়নি। আপনার দুই ধাপের সাইন ইন শেষ হয়ে থাকতে পারে; আবার সাইন ইন করুন।",
      none: "এখনো কিছু লেখা হয়নি। বিলুনা বিনামূল্যের প্ল্যানে চলে, তাই আজ খরচ ৳ ০।",
      delete: "সরিয়ে দিন",
      deleteConfirm:
        "এই এন্ট্রিটি সরাবেন? সরানো হয়েছে, এই তথ্য অডিট লগে থেকে যাবে।",
    },
    months: {
      title: "মাসিক প্রতিবেদন",
      month: "মাস",
      in: "আয়",
      out: "ব্যয়",
      balance: "স্থিতি",
    },
    usage: {
      title: "বিনামূল্যের এআই সুবিধার ব্যবহার",
      intro:
        "প্রতিদিন কতজন বিলুনার এআই ব্যবহার করেছেন আর কতগুলো বার্তা পাঠিয়েছেন। শুধু মোট সংখ্যা, কে তা কখনো নয়।",
      allowance: "প্রত্যেকে দিনে সর্বোচ্চ {n}টি এআই বার্তা বিনামূল্যে পাঠাতে পারেন।",
      day: "দিন",
      people: "মানুষ",
      messages: "বার্তা",
      none: "গত ১৪ দিনে কোনো এআই ব্যবহার হয়নি।",
    },
    plans: {
      title: "যা দিয়ে বিলুনা বিনামূল্যে চলে",
      items: [
        "ওয়েবসাইট ও সার্ভার: ভার্সেল হবি (বিনামূল্যের প্ল্যান)",
        "ডেটাবেস ও সাইন ইন: সুপাবেস ফ্রি",
        "এআই: ক্লাউডফ্লেয়ার ওয়ার্কার্স এআই-তে জেমা (দৈনিক বিনামূল্যের সুবিধা)",
        "ম্যাপ, বিশ্বকোষ ও গবেষণাপত্র: ওপেনস্ট্রিটম্যাপ, উইকিপিডিয়া ও ওপেনঅ্যালেক্স (বিনামূল্যের পাবলিক সেবা)",
      ],
      rule: "আপনার সিদ্ধান্ত ছাড়া বিলুনা কখনো কোনো পেইড প্ল্যান বা পেমেন্ট কার্ড যোগ করে না।",
    },
  },
};
