/** Words for the cards the do-anything chat shows when one of BiLuna's features does a request. */

export const assistantEn = {
  kinds: {
    confirmed: "BiLuna pharmacy",
    printed: "Printed price (MRP)",
    reported: "BiLuna users paid",
  },
  typical: "typical per unit",
  last12: "last 12 months",
  noPrices: "No prices found for this name yet.",
  billNote: "Prices change and the final bill can differ.",
  allPrices: "All prices",
  call: "Call",
  directions: "Directions",
  emergencyListed: "Emergency department listed",
  mapNote:
    "From OpenStreetMap, by distance only. Call before you go; only the place can confirm a doctor or bed is free.",
  noPlaces: "No places found on the map near there.",
  openNavigator: "Open in Navigator",
  useLocation: "Find near my location",
  noDoctors: "There are no checked doctors on BiLuna yet.",
  askAppointment: "Ask for an appointment",
  checked: "BMDC checked by BiLuna",
  noDoses: "No medicines with times today. You can add them in Medicine.",
  next: "Next",
  status: {
    taken: "Taken",
    missed: "Missed",
    skipped: "Skipped",
    later: "Later",
  } as Record<string, string>,
  openMedicine: "Open Medicine",
  medName: "Medicine",
  medDose: "Dose (your words)",
  medTimes: "Reminder times",
  noDose: "Not given: add it in Medicine if you know it",
  noTimes: "No times given: no reminder will be set",
  copyNote:
    "BiLuna copied only what you wrote. It never chooses or changes a dose.",
  add: "Add to my medicines",
  added: "Added to your medicines.",
  addFailed: "Could not add it. Please add it in Medicine.",
  addLimit: "You already have 30 medicines. Remove old ones in Medicine first.",
  send: "Send to a pharmacist",
  sent: "Sent. A checked pharmacist will answer in Medicine → Ask a pharmacist.",
  sendFailed: "Could not send. Please try again from Medicine.",
  cancel: "No, thanks",
  cancelled: "Not sent.",
  noStock: "No BiLuna pharmacy lists this medicine yet.",
  inStock: "In stock",
  outOfStock: "Not in stock",
  stockNote:
    "Each pharmacy's own list. Confirm with the pharmacy before you go.",
  notInRegister:
    "Not found in BiLuna’s copy of the DGDA register. Check the spelling, or the official register.",
  registerNote:
    "Found in BiLuna’s copy of the official DGDA register. A registered name does not prove a pack is genuine.",
  dar: "DAR",
  noAlerts:
    "No official alert found for this name in BiLuna’s copy. This does not prove a batch is safe.",
  alertNote:
    "From official safety alerts BiLuna keeps a copy of. Check the batch on your pack.",
  noPapers: "No papers found.",
  papersNote:
    "Real papers from OpenAlex. BiLuna never makes up papers or citations.",
  openAcademy: "More in Academy",
  open: "Open",
  features: {
    body3d: "3D anatomy",
    pharmacy_finder: "Pharmacy finder",
    medicine: "BiLuna Medicine",
    navigator: "BiLuna Navigator",
    emergency_list: "Emergency hospitals",
    doctors: "BiLuna doctors",
    academy: "BiLuna Academy",
    prices: "Medicine prices",
    expenses: "My health expenses",
    financial_help: "Financial help",
    profile: "My health profile",
    dashboard: "My dashboard",
  } as Record<string, string>,
  helpText:
    "Government, hospital and charity help with treatment costs, each with its sources and how to apply.",
  openHelp: "See financial help",
  level: { simple: "Simple", medium: "Medium", advanced: "Advanced" } as Record<
    string,
    string
  >,
  levelLabel: "Level",
  others: "Other answers you may hear",
  sources: "Sources",
};

export type AssistantDict = typeof assistantEn;

export const assistantBn: AssistantDict = {
  kinds: {
    confirmed: "বিলুনা ফার্মেসি",
    printed: "ছাপা দাম (এমআরপি)",
    reported: "ব্যবহারকারীরা যা দিয়েছেন",
  },
  typical: "সাধারণত প্রতি ইউনিট",
  last12: "গত ১২ মাস",
  noPrices: "এই নামে এখনো কোনো দাম পাওয়া যায়নি।",
  billNote: "দাম বদলায়, চূড়ান্ত বিল আলাদা হতে পারে।",
  allPrices: "সব দাম",
  call: "কল করুন",
  directions: "পথ দেখুন",
  emergencyListed: "জরুরি বিভাগ লেখা আছে",
  mapNote:
    "ওপেনস্ট্রিটম্যাপ থেকে, শুধু দূরত্ব অনুযায়ী। যাওয়ার আগে ফোন করুন; ডাক্তার বা বেড খালি আছে কি না শুধু সেই প্রতিষ্ঠান বলতে পারে।",
  noPlaces: "ম্যাপে সেখানে কাছাকাছি কোনো জায়গা পাওয়া যায়নি।",
  openNavigator: "নেভিগেটরে খুলুন",
  useLocation: "আমার অবস্থানের কাছে খুঁজুন",
  noDoctors: "বিলুনায় এখনো যাচাই করা কোনো ডাক্তার নেই।",
  askAppointment: "অ্যাপয়েন্টমেন্ট চান",
  checked: "বিলুনা বিএমডিসি যাচাই করেছে",
  noDoses: "আজ সময়সহ কোনো ওষুধ নেই। মেডিসিনে যোগ করতে পারেন।",
  next: "পরের ডোজ",
  status: {
    taken: "খেয়েছি",
    missed: "বাদ পড়েছে",
    skipped: "বাদ দিয়েছি",
    later: "পরে",
  } as Record<string, string>,
  openMedicine: "মেডিসিন খুলুন",
  medName: "ওষুধ",
  medDose: "ডোজ (আপনার লেখা)",
  medTimes: "রিমাইন্ডারের সময়",
  noDose: "দেওয়া হয়নি: জানা থাকলে মেডিসিনে যোগ করুন",
  noTimes: "সময় দেওয়া হয়নি: কোনো রিমাইন্ডার থাকবে না",
  copyNote:
    "বিলুনা শুধু আপনি যা লিখেছেন তা-ই নিয়েছে। বিলুনা কখনো ডোজ ঠিক করে বা বদলায় না।",
  add: "আমার ওষুধে যোগ করুন",
  added: "আপনার ওষুধে যোগ হয়েছে।",
  addFailed: "যোগ করা যায়নি। মেডিসিনে গিয়ে যোগ করুন।",
  addLimit: "আপনার আগেই ৩০টি ওষুধ আছে। আগে মেডিসিনে পুরোনোগুলো সরান।",
  send: "ফার্মাসিস্টকে পাঠান",
  sent: "পাঠানো হয়েছে। একজন যাচাই করা ফার্মাসিস্ট মেডিসিন → ফার্মাসিস্টকে জিজ্ঞাসা অংশে উত্তর দেবেন।",
  sendFailed: "পাঠানো যায়নি। মেডিসিন থেকে আবার চেষ্টা করুন।",
  cancel: "না, থাক",
  cancelled: "পাঠানো হয়নি।",
  noStock: "এখনো কোনো বিলুনা ফার্মেসি এই ওষুধের তালিকা দেয়নি।",
  inStock: "স্টকে আছে",
  outOfStock: "স্টকে নেই",
  stockNote:
    "প্রতিটি ফার্মেসির নিজের তালিকা। যাওয়ার আগে ফার্মেসি থেকে নিশ্চিত হয়ে নিন।",
  notInRegister:
    "বিলুনার কাছে থাকা ডিজিডিএ নিবন্ধনের কপিতে পাওয়া যায়নি। বানান দেখুন, অথবা সরকারি নিবন্ধন দেখুন।",
  registerNote:
    "বিলুনার কাছে থাকা সরকারি ডিজিডিএ নিবন্ধনের কপিতে পাওয়া গেছে। নিবন্ধিত নাম মানেই প্যাকেট আসল, এমন প্রমাণ নয়।",
  dar: "ডিএআর",
  noAlerts:
    "বিলুনার কপিতে এই নামে কোনো সরকারি সতর্কতা পাওয়া যায়নি। এর মানে ব্যাচটি নিরাপদ, এমন প্রমাণ নয়।",
  alertNote:
    "বিলুনার কাছে থাকা সরকারি নিরাপত্তা সতর্কতা থেকে। আপনার প্যাকেটের ব্যাচ নম্বর মিলিয়ে দেখুন।",
  noPapers: "কোনো গবেষণাপত্র পাওয়া যায়নি।",
  papersNote:
    "ওপেনঅ্যালেক্সের আসল গবেষণাপত্র। বিলুনা কখনো গবেষণাপত্র বা উদ্ধৃতি বানায় না।",
  openAcademy: "একাডেমিতে আরও",
  open: "খুলুন",
  features: {
    body3d: "থ্রিডি অ্যানাটমি",
    pharmacy_finder: "ফার্মেসি খোঁজা",
    medicine: "বিলুনা মেডিসিন",
    navigator: "বিলুনা নেভিগেটর",
    emergency_list: "জরুরি হাসপাতাল",
    doctors: "বিলুনার ডাক্তার",
    academy: "বিলুনা একাডেমি",
    prices: "ওষুধের দাম",
    expenses: "আমার স্বাস্থ্য খরচ",
    financial_help: "আর্থিক সাহায্য",
    profile: "আমার স্বাস্থ্য প্রোফাইল",
    dashboard: "আমার ড্যাশবোর্ড",
  } as Record<string, string>,
  helpText:
    "চিকিৎসার খরচে সরকারি, হাসপাতাল ও দাতব্য সাহায্য, প্রতিটির উৎস আর আবেদনের নিয়মসহ।",
  openHelp: "আর্থিক সাহায্য দেখুন",
  level: { simple: "সহজ", medium: "মাঝারি", advanced: "উন্নত" } as Record<
    string,
    string
  >,
  levelLabel: "স্তর",
  others: "অন্য যেসব উত্তর শুনতে পারেন",
  sources: "উৎস",
};
