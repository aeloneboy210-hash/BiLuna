/**
 * 100 everyday health tips, in English and Bangla, one shown each day on the patient dashboard.
 * General advice for everyone, based on common public-health guidance (WHO, DGHS Bangladesh):
 * no diagnosis, no medicine doses, nothing that replaces a doctor. Bangla uses আপনি.
 */
import type { IconName } from "@/lib/ui/icons";

export type TipCategory =
  | "water"
  | "food"
  | "move"
  | "sleep"
  | "mind"
  | "hygiene"
  | "safety"
  | "habits"
  | "checkups"
  | "season";

export type Tip = {
  id: number;
  cat: TipCategory;
  en: { title: string; text: string };
  bn: { title: string; text: string };
};

/** BiLuna's own line icon for each kind of tip, drawn in the brand blue. */
export const TIP_ICON: Record<TipCategory, IconName> = {
  water: "droplet",
  food: "utensils",
  move: "activity",
  sleep: "moon",
  mind: "brain",
  hygiene: "sparkles",
  safety: "shield",
  habits: "pill",
  checkups: "stethoscope",
  season: "sun",
};

type Row = [TipCategory, string, string, string, string];

const ROWS: Row[] = [
  // Water (10)
  [
    "water",
    "Stay hydrated",
    "Drink enough water through the day, more on hot days and when you sweat.",
    "পর্যাপ্ত পানি পান করুন",
    "সারাদিন পর্যাপ্ত পানি পান করুন; গরমের দিনে ও ঘাম হলে আরও বেশি।",
  ],
  [
    "water",
    "Drink safe water",
    "Drink boiled, filtered or treated water, especially in the rainy season.",
    "নিরাপদ পানি পান করুন",
    "ফোটানো, ছাঁকা বা বিশুদ্ধ করা পানি পান করুন, বিশেষ করে বর্ষাকালে।",
  ],
  [
    "water",
    "Check your tube well",
    "If you use a tube well, have it tested for arsenic; a green-marked well is safe to drink from.",
    "টিউবওয়েল পরীক্ষা করান",
    "টিউবওয়েলের পানি ব্যবহার করলে আর্সেনিক পরীক্ষা করান; সবুজ চিহ্নের টিউবওয়েলের পানি পান করা নিরাপদ।",
  ],
  [
    "water",
    "Start the day with water",
    "A glass of water after waking up is an easy habit to begin the day.",
    "পানি দিয়ে দিন শুরু করুন",
    "ঘুম থেকে উঠে এক গ্লাস পানি পান করা দিন শুরুর একটি সহজ অভ্যাস।",
  ],
  [
    "water",
    "Carry a water bottle",
    "Keep a clean bottle of safe water with you when you go out.",
    "পানির বোতল সঙ্গে রাখুন",
    "বাইরে গেলে নিরাপদ পানির একটি পরিষ্কার বোতল সঙ্গে রাখুন।",
  ],
  [
    "water",
    "Choose water over sugary drinks",
    "Soft drinks and packaged juices have a lot of sugar; water is the better everyday drink.",
    "মিষ্টি পানীয়ের বদলে পানি",
    "কোমল পানীয় ও প্যাকেটের জুসে অনেক চিনি থাকে; প্রতিদিনের জন্য পানিই ভালো।",
  ],
  [
    "water",
    "Know the signs of thirst",
    "Dark yellow urine and a dry mouth can mean your body needs more water.",
    "পানিশূন্যতার লক্ষণ চিনুন",
    "গাঢ় হলুদ প্রস্রাব ও মুখ শুকিয়ে যাওয়া মানে শরীরের আরও পানি দরকার হতে পারে।",
  ],
  [
    "water",
    "Keep ORS at home",
    "Keep oral saline (ORS) at home and mix it exactly as the packet says if someone has loose motions.",
    "ঘরে খাবার স্যালাইন রাখুন",
    "ঘরে খাবার স্যালাইন রাখুন; পাতলা পায়খানা হলে প্যাকেটে লেখা নিয়ম ঠিকঠাক মেনে বানান।",
  ],
  [
    "water",
    "Store water covered",
    "Keep drinking water in a clean, covered pot and use a clean cup or ladle to take it out.",
    "পানি ঢেকে রাখুন",
    "খাবার পানি পরিষ্কার, ঢাকনা দেওয়া পাত্রে রাখুন এবং পরিষ্কার মগ বা চামচ দিয়ে তুলুন।",
  ],
  [
    "water",
    "Water for older people",
    "Older people may not feel thirsty; remind them to drink water regularly.",
    "বয়স্কদের পানি পান",
    "বয়স্কদের পিপাসা কম লাগতে পারে; তাঁদের নিয়মিত পানি পান করতে মনে করিয়ে দিন।",
  ],

  // Food (20)
  [
    "food",
    "Fill half your plate with vegetables",
    "Make vegetables and fruit about half of each meal.",
    "থালার অর্ধেক সবজি",
    "প্রতিবেলার খাবারের প্রায় অর্ধেক সবজি ও ফল দিয়ে পূরণ করুন।",
  ],
  [
    "food",
    "Eat less salt",
    "Use less salt in cooking and avoid adding extra salt at the table.",
    "লবণ কম খান",
    "রান্নায় লবণ কম দিন এবং খাওয়ার সময় পাতে আলাদা লবণ নেবেন না।",
  ],
  [
    "food",
    "Cut down on sugar",
    "Take less sugar in tea and eat sweets only now and then.",
    "চিনি কমান",
    "চায়ে চিনি কম দিন এবং মিষ্টি মাঝে মাঝে খান।",
  ],
  [
    "food",
    "Eat seasonal fruit",
    "Local seasonal fruits like guava, papaya and amla are healthy and affordable.",
    "মৌসুমি ফল খান",
    "পেয়ারা, পেঁপে, আমলকীর মতো দেশি মৌসুমি ফল স্বাস্থ্যকর ও সাশ্রয়ী।",
  ],
  [
    "food",
    "Add lentils and beans",
    "Dal, chickpeas and beans give protein and fibre at a low cost.",
    "ডাল ও শিম খান",
    "ডাল, ছোলা ও শিম কম খরচে প্রোটিন ও আঁশ দেয়।",
  ],
  [
    "food",
    "Eat small fish",
    "Small fish like mola, eaten with the bones, are rich in calcium and vitamins.",
    "ছোট মাছ খান",
    "মলা-ঢেলার মতো ছোট মাছ কাঁটাসহ খেলে প্রচুর ক্যালসিয়াম ও ভিটামিন পাওয়া যায়।",
  ],
  [
    "food",
    "Choose less fried food",
    "Have fried snacks like singara and puri less often; boiled or baked food is lighter.",
    "ভাজাপোড়া কম খান",
    "সিঙ্গারা, পুরির মতো ভাজা খাবার কম খান; সেদ্ধ বা সেঁকা খাবার হালকা।",
  ],
  [
    "food",
    "Do not reuse frying oil",
    "Oil heated again and again is harmful; use fresh oil and only as much as you need.",
    "পোড়া তেল আবার ব্যবহার নয়",
    "বারবার গরম করা তেল ক্ষতিকর; প্রয়োজনমতো নতুন তেল ব্যবহার করুন।",
  ],
  [
    "food",
    "Eat green leafy vegetables",
    "Shak like spinach and red amaranth give iron and vitamins.",
    "শাক খান",
    "পালং, লালশাকের মতো শাক আয়রন ও ভিটামিন দেয়।",
  ],
  [
    "food",
    "Do not skip breakfast",
    "A simple breakfast gives you energy and helps you avoid overeating later.",
    "সকালের নাশতা বাদ দেবেন না",
    "সাধারণ একটি নাশতা শক্তি দেয় এবং পরে বেশি খাওয়া এড়াতে সাহায্য করে।",
  ],
  [
    "food",
    "Watch your rice portion",
    "A smaller portion of rice with more vegetables and dal makes a more balanced meal.",
    "ভাতের পরিমাণ খেয়াল করুন",
    "ভাত একটু কম আর সবজি-ডাল বেশি নিলে খাবার আরও সুষম হয়।",
  ],
  [
    "food",
    "Wash fruit and vegetables",
    "Wash fruit and vegetables well with safe water before eating or cooking.",
    "ফল-সবজি ধুয়ে নিন",
    "খাওয়া বা রান্নার আগে ফল ও সবজি নিরাপদ পানিতে ভালো করে ধুয়ে নিন।",
  ],
  [
    "food",
    "Cook meat and eggs well",
    "Cook meat, fish and eggs until fully done to avoid food poisoning.",
    "মাংস-ডিম ভালো করে রান্না করুন",
    "খাদ্যে বিষক্রিয়া এড়াতে মাংস, মাছ ও ডিম পুরোপুরি সেদ্ধ করে রান্না করুন।",
  ],
  [
    "food",
    "Be careful with street food",
    "Choose street food that is freshly cooked and hot, from a clean stall.",
    "রাস্তার খাবারে সতর্ক থাকুন",
    "রাস্তার খাবার খেলে পরিষ্কার দোকান থেকে সদ্য রান্না করা গরম খাবার বেছে নিন।",
  ],
  [
    "food",
    "Keep cooked food covered",
    "Cover cooked food and eat leftovers soon; do not keep them out for long in the heat.",
    "রান্না খাবার ঢেকে রাখুন",
    "রান্না খাবার ঢেকে রাখুন এবং বাসি খাবার দ্রুত খেয়ে নিন; গরমে বেশিক্ষণ বাইরে রাখবেন না।",
  ],
  [
    "food",
    "Use iodized salt",
    "Use iodized salt at home; iodine is needed for the thyroid and for children's growth.",
    "আয়োডিনযুক্ত লবণ ব্যবহার করুন",
    "ঘরে আয়োডিনযুক্ত লবণ ব্যবহার করুন; থাইরয়েড ও শিশুর বৃদ্ধির জন্য আয়োডিন দরকার।",
  ],
  [
    "food",
    "Eat slowly",
    "Eat slowly and stop when you feel comfortably full.",
    "ধীরে খান",
    "ধীরে ধীরে খান এবং আরামদায়কভাবে পেট ভরলে থামুন।",
  ],
  [
    "food",
    "Choose whole grains sometimes",
    "Red rice, atta roti and oats keep you full longer than white flour.",
    "মাঝে মাঝে গোটা শস্য",
    "লাল চাল, আটার রুটি ও ওটস ময়দার চেয়ে বেশিক্ষণ পেট ভরা রাখে।",
  ],
  [
    "food",
    "Have an egg or milk",
    "An egg or a glass of milk adds good protein to your day.",
    "ডিম বা দুধ খান",
    "একটি ডিম বা এক গ্লাস দুধ দিনে ভালো প্রোটিন যোগ করে।",
  ],
  [
    "food",
    "Limit packaged snacks",
    "Chips, instant noodles and biscuits are high in salt, oil or sugar; keep them as an occasional snack.",
    "প্যাকেটের খাবার কম খান",
    "চিপস, ইনস্ট্যান্ট নুডলস ও বিস্কুটে লবণ, তেল বা চিনি বেশি; মাঝে মাঝে খান।",
  ],

  // Move (10)
  [
    "move",
    "Walk every day",
    "Aim for about 30 minutes of brisk walking on most days.",
    "প্রতিদিন হাঁটুন",
    "সপ্তাহের বেশিরভাগ দিন প্রায় ৩০ মিনিট দ্রুত হাঁটার চেষ্টা করুন।",
  ],
  [
    "move",
    "Take the stairs",
    "Use the stairs instead of the lift when you can.",
    "সিঁড়ি ব্যবহার করুন",
    "সম্ভব হলে লিফটের বদলে সিঁড়ি ব্যবহার করুন।",
  ],
  [
    "move",
    "Stand up often",
    "If you sit for long, stand up and move for a few minutes every hour.",
    "মাঝে মাঝে উঠে দাঁড়ান",
    "অনেকক্ষণ বসে থাকলে প্রতি ঘণ্টায় কয়েক মিনিট উঠে হাঁটাচলা করুন।",
  ],
  [
    "move",
    "Stretch in the morning",
    "A few minutes of gentle stretching after waking helps loosen stiff muscles.",
    "সকালে শরীর টানটান করুন",
    "ঘুম থেকে উঠে কয়েক মিনিট হালকা স্ট্রেচিং শক্ত পেশি নরম করতে সাহায্য করে।",
  ],
  [
    "move",
    "Walk after meals",
    "A short, easy walk after dinner helps digestion.",
    "খাওয়ার পর হাঁটুন",
    "রাতের খাবারের পর অল্প, ধীরে হাঁটা হজমে সাহায্য করে।",
  ],
  [
    "move",
    "Make housework count",
    "Sweeping, gardening and carrying shopping are all good physical activity.",
    "ঘরের কাজও ব্যায়াম",
    "ঝাড়ু দেওয়া, বাগান করা, বাজার বয়ে আনা—সবই ভালো শারীরিক কাজ।",
  ],
  [
    "move",
    "Play with children",
    "Playing outdoors with children keeps both you and them active.",
    "শিশুদের সঙ্গে খেলুন",
    "শিশুদের সঙ্গে বাইরে খেললে আপনি ও তারা দুজনেই সক্রিয় থাকেন।",
  ],
  [
    "move",
    "Exercise in cooler hours",
    "On hot days, walk or exercise early in the morning or in the evening.",
    "ঠান্ডা সময়ে ব্যায়াম করুন",
    "গরমের দিনে খুব সকালে বা সন্ধ্যায় হাঁটুন বা ব্যায়াম করুন।",
  ],
  [
    "move",
    "Strengthen your muscles",
    "Twice a week, do simple strength exercises like squats or lifting water bottles.",
    "পেশি মজবুত করুন",
    "সপ্তাহে দুবার স্কোয়াট বা পানির বোতল তোলার মতো সহজ ব্যায়াম করুন।",
  ],
  [
    "move",
    "Start slowly",
    "If you are new to exercise, start with a little and add more each week.",
    "ধীরে শুরু করুন",
    "ব্যায়াম নতুন হলে অল্প দিয়ে শুরু করুন এবং প্রতি সপ্তাহে একটু বাড়ান।",
  ],

  // Sleep (8)
  [
    "sleep",
    "Sleep 7 to 9 hours",
    "Most adults need 7 to 9 hours of sleep each night.",
    "৭ থেকে ৯ ঘণ্টা ঘুমান",
    "বেশিরভাগ প্রাপ্তবয়স্কের প্রতি রাতে ৭ থেকে ৯ ঘণ্টা ঘুম দরকার।",
  ],
  [
    "sleep",
    "Keep a regular bedtime",
    "Going to bed and waking at the same time each day helps you sleep better.",
    "নির্দিষ্ট সময়ে ঘুমান",
    "প্রতিদিন একই সময়ে ঘুমাতে যাওয়া ও ওঠা ভালো ঘুমে সাহায্য করে।",
  ],
  [
    "sleep",
    "Put the phone away",
    "Stop using your phone about 30 minutes before sleep.",
    "ঘুমের আগে ফোন রাখুন",
    "ঘুমানোর প্রায় ৩০ মিনিট আগে ফোন ব্যবহার বন্ধ করুন।",
  ],
  [
    "sleep",
    "Less tea at night",
    "Tea, coffee and cola late in the day can keep you awake.",
    "রাতে চা কম",
    "দিনের শেষে চা, কফি ও কোলা ঘুমে ব্যাঘাত ঘটাতে পারে।",
  ],
  [
    "sleep",
    "Use a mosquito net",
    "Sleep under a mosquito net to rest well and stay safe from mosquito-borne illness.",
    "মশারি টানিয়ে ঘুমান",
    "মশারি টানিয়ে ঘুমালে ভালো বিশ্রাম হয় এবং মশাবাহিত রোগ থেকে নিরাপদ থাকেন।",
  ],
  [
    "sleep",
    "Keep the room dark and airy",
    "A dark, quiet and airy room helps you fall asleep.",
    "ঘর অন্ধকার ও বাতাসময় রাখুন",
    "অন্ধকার, শান্ত ও বাতাসময় ঘর দ্রুত ঘুম আসতে সাহায্য করে।",
  ],
  [
    "sleep",
    "Keep naps short",
    "If you nap in the day, keep it under 30 minutes.",
    "দুপুরের ঘুম ছোট রাখুন",
    "দিনে ঘুমালে ৩০ মিনিটের কম ঘুমান।",
  ],
  [
    "sleep",
    "Ask about loud snoring",
    "Loud snoring with pauses in breathing is worth mentioning to a doctor.",
    "জোরে নাক ডাকা",
    "জোরে নাক ডাকা ও শ্বাস থেমে যাওয়ার কথা ডাক্তারকে জানানো ভালো।",
  ],

  // Mind (10)
  [
    "mind",
    "Talk to someone",
    "Sharing your worries with a trusted person can make them lighter.",
    "কারো সঙ্গে কথা বলুন",
    "বিশ্বস্ত কারো সঙ্গে দুশ্চিন্তার কথা বললে মন হালকা হয়।",
  ],
  [
    "mind",
    "Breathe slowly",
    "When stressed, breathe in slowly for 4 counts and out for 6, a few times.",
    "ধীরে শ্বাস নিন",
    "চাপ লাগলে ৪ গোনা পর্যন্ত ধীরে শ্বাস নিন, ৬ গোনা পর্যন্ত ছাড়ুন; কয়েকবার করুন।",
  ],
  [
    "mind",
    "Spend time outdoors",
    "A little time in daylight and fresh air can lift your mood.",
    "বাইরে সময় কাটান",
    "দিনের আলো ও খোলা বাতাসে কিছুক্ষণ থাকলে মন ভালো হয়।",
  ],
  [
    "mind",
    "Take screen breaks",
    "Look away from screens for a few minutes every half hour.",
    "স্ক্রিন থেকে বিরতি",
    "প্রতি আধা ঘণ্টায় কয়েক মিনিট স্ক্রিন থেকে চোখ সরিয়ে রাখুন।",
  ],
  [
    "mind",
    "Do something you enjoy",
    "Make time each week for a hobby, prayer, music or anything that calms you.",
    "পছন্দের কাজ করুন",
    "প্রতি সপ্তাহে শখ, প্রার্থনা, গান বা যা আপনাকে শান্ত করে তার জন্য সময় রাখুন।",
  ],
  [
    "mind",
    "Write it down",
    "Writing your thoughts or a short to-do list can ease a busy mind.",
    "লিখে ফেলুন",
    "মনের কথা বা ছোট একটি কাজের তালিকা লিখলে ব্যস্ত মন শান্ত হয়।",
  ],
  [
    "mind",
    "Stay connected",
    "Call or visit a friend or relative you have not spoken to in a while.",
    "যোগাযোগ রাখুন",
    "অনেকদিন কথা হয়নি এমন বন্ধু বা আত্মীয়কে ফোন করুন বা দেখা করুন।",
  ],
  [
    "mind",
    "Be kind to yourself",
    "Everyone has hard days; speak to yourself as you would to a friend.",
    "নিজের প্রতি সদয় হোন",
    "সবারই কঠিন দিন আসে; বন্ধুর সঙ্গে যেভাবে কথা বলেন নিজের সঙ্গেও সেভাবে বলুন।",
  ],
  [
    "mind",
    "Mental health is health",
    "If sadness or worry lasts for weeks, it is okay to ask a doctor or counsellor for help.",
    "মানসিক স্বাস্থ্যও স্বাস্থ্য",
    "কয়েক সপ্তাহ ধরে মন খারাপ বা দুশ্চিন্তা থাকলে ডাক্তার বা কাউন্সেলরের সাহায্য নেওয়া ঠিক আছে।",
  ],
  [
    "mind",
    "Help someone",
    "A small act of kindness can improve your mood as well as theirs.",
    "কাউকে সাহায্য করুন",
    "ছোট্ট একটি ভালো কাজ তাঁর মতো আপনার মনও ভালো করতে পারে।",
  ],

  // Hygiene (10)
  [
    "hygiene",
    "Wash your hands",
    "Wash hands with soap for 20 seconds before eating and after using the toilet.",
    "হাত ধুয়ে নিন",
    "খাওয়ার আগে ও টয়লেটের পরে সাবান দিয়ে ২০ সেকেন্ড হাত ধুয়ে নিন।",
  ],
  [
    "hygiene",
    "Brush twice a day",
    "Brush your teeth in the morning and before bed with fluoride toothpaste.",
    "দিনে দুবার দাঁত ব্রাশ",
    "সকালে ও ঘুমানোর আগে ফ্লোরাইডযুক্ত টুথপেস্ট দিয়ে দাঁত ব্রাশ করুন।",
  ],
  [
    "hygiene",
    "Cover coughs and sneezes",
    "Cough or sneeze into a tissue or your elbow, not your hands.",
    "হাঁচি-কাশি ঢেকে দিন",
    "হাতে নয়, টিস্যু বা কনুইয়ের ভাঁজে হাঁচি-কাশি দিন।",
  ],
  [
    "hygiene",
    "Use a clean toilet",
    "Use a sanitary latrine and keep it clean to stop the spread of disease.",
    "স্বাস্থ্যসম্মত টয়লেট",
    "রোগ ছড়ানো ঠেকাতে স্বাস্থ্যসম্মত টয়লেট ব্যবহার করুন ও পরিষ্কার রাখুন।",
  ],
  [
    "hygiene",
    "Wear sandals outside",
    "Wear sandals or shoes outside to protect your feet from worms and cuts.",
    "বাইরে স্যান্ডেল পরুন",
    "কৃমি ও কাটা থেকে পা বাঁচাতে বাইরে স্যান্ডেল বা জুতা পরুন।",
  ],
  [
    "hygiene",
    "Trim your nails",
    "Keep nails short and clean; germs hide under long nails.",
    "নখ ছোট রাখুন",
    "নখ ছোট ও পরিষ্কার রাখুন; বড় নখের নিচে জীবাণু লুকায়।",
  ],
  [
    "hygiene",
    "Change your towel often",
    "Wash towels and bedsheets regularly and dry them in the sun.",
    "তোয়ালে নিয়মিত ধুয়ে নিন",
    "তোয়ালে ও বিছানার চাদর নিয়মিত ধুয়ে রোদে শুকান।",
  ],
  [
    "hygiene",
    "Keep the kitchen clean",
    "Clean cutting boards and knives after cutting raw meat or fish.",
    "রান্নাঘর পরিষ্কার রাখুন",
    "কাঁচা মাছ-মাংস কাটার পর বঁটি, ছুরি ও কাটার বোর্ড পরিষ্কার করুন।",
  ],
  [
    "hygiene",
    "Do not share personal items",
    "Do not share toothbrushes, razors or nail cutters.",
    "ব্যক্তিগত জিনিস ভাগ নয়",
    "টুথব্রাশ, রেজর বা নেইল কাটার অন্যের সঙ্গে ভাগ করবেন না।",
  ],
  [
    "hygiene",
    "Throw rubbish in a bin",
    "Keep rubbish covered and away from the house to keep flies and rats away.",
    "ময়লা নির্দিষ্ট জায়গায় ফেলুন",
    "মাছি ও ইঁদুর দূরে রাখতে ময়লা ঢেকে বাড়ি থেকে দূরে ফেলুন।",
  ],

  // Safety (12)
  [
    "safety",
    "Wear a helmet",
    "Always wear a helmet on a motorbike, including the passenger.",
    "হেলমেট পরুন",
    "মোটরসাইকেলে সবসময় হেলমেট পরুন, পেছনের যাত্রীও।",
  ],
  [
    "safety",
    "Use the seat belt",
    "Wear a seat belt in a car or bus, in the front and the back.",
    "সিটবেল্ট বাঁধুন",
    "গাড়ি বা বাসে সামনে-পেছনে সবখানে সিটবেল্ট বাঁধুন।",
  ],
  [
    "safety",
    "Cross the road carefully",
    "Use foot-over-bridges or zebra crossings and look both ways before crossing.",
    "সাবধানে রাস্তা পার হোন",
    "ফুটওভারব্রিজ বা জেব্রা ক্রসিং ব্যবহার করুন এবং দুদিক দেখে রাস্তা পার হোন।",
  ],
  [
    "safety",
    "Watch children near water",
    "Never leave young children alone near ponds, buckets or water.",
    "পানির কাছে শিশুদের নজরে রাখুন",
    "ছোট শিশুদের পুকুর, বালতি বা পানির কাছে কখনো একা রাখবেন না।",
  ],
  [
    "safety",
    "Learn to swim",
    "Teach children to swim; it protects them from drowning.",
    "সাঁতার শিখুন",
    "শিশুদের সাঁতার শেখান; এটি ডুবে যাওয়া থেকে রক্ষা করে।",
  ],
  [
    "safety",
    "Keep medicines out of reach",
    "Store medicines and cleaning products where children cannot reach them.",
    "ওষুধ নাগালের বাইরে রাখুন",
    "ওষুধ ও পরিষ্কারক দ্রব্য শিশুদের নাগালের বাইরে রাখুন।",
  ],
  [
    "safety",
    "Check the gas stove",
    "Turn off the gas after cooking and check the line for leaks.",
    "গ্যাসের চুলা বন্ধ করুন",
    "রান্নার পর গ্যাস বন্ধ করুন এবং লাইনে লিক আছে কিনা দেখুন।",
  ],
  [
    "safety",
    "Let smoke out",
    "Open a window or use a chimney when cooking on a wood or clay stove.",
    "ধোঁয়া বের হতে দিন",
    "কাঠ বা মাটির চুলায় রান্না করলে জানালা খুলে দিন বা চিমনি ব্যবহার করুন।",
  ],
  [
    "safety",
    "Do not overload sockets",
    "Too many plugs on one socket can cause an electrical fire.",
    "এক সকেটে বেশি প্লাগ নয়",
    "একটি সকেটে অনেক প্লাগ লাগালে বৈদ্যুতিক আগুন লাগতে পারে।",
  ],
  [
    "safety",
    "Snakebite: go to hospital",
    "After a snakebite, keep the person still and take them to a hospital at once, not to an ojha.",
    "সাপে কাটলে হাসপাতালে যান",
    "সাপে কাটলে রোগীকে নড়াচড়া করতে দেবেন না এবং ওঝার কাছে নয়, এখনই হাসপাতালে নিন।",
  ],
  [
    "safety",
    "Save emergency numbers",
    "Save 999 and a nearby hospital's number in your phone.",
    "জরুরি নম্বর রাখুন",
    "ফোনে ৯৯৯ এবং কাছের হাসপাতালের নম্বর সেভ করে রাখুন।",
  ],
  [
    "safety",
    "Lift with your legs",
    "When lifting something heavy, bend your knees and keep your back straight.",
    "পা ভাঁজ করে ভারী জিনিস তুলুন",
    "ভারী কিছু তোলার সময় হাঁটু ভাঁজ করুন এবং পিঠ সোজা রাখুন।",
  ],

  // Habits (8)
  [
    "habits",
    "Stay away from smoking",
    "Not smoking is one of the best things you can do for your heart and lungs.",
    "ধূমপান থেকে দূরে থাকুন",
    "ধূমপান না করা হৃদয় ও ফুসফুসের জন্য সবচেয়ে ভালো কাজগুলোর একটি।",
  ],
  [
    "habits",
    "Avoid jorda and gul",
    "Jorda, gul and betel leaf with tobacco raise the risk of mouth cancer.",
    "জর্দা ও গুল এড়িয়ে চলুন",
    "জর্দা, গুল ও তামাকসহ পান মুখের ক্যান্সারের ঝুঁকি বাড়ায়।",
  ],
  [
    "habits",
    "Protect others from smoke",
    "Never smoke near children, pregnant women or indoors.",
    "অন্যকে ধোঁয়া থেকে বাঁচান",
    "শিশু, গর্ভবতী নারীর কাছে বা ঘরের ভেতরে কখনো ধূমপান করবেন না।",
  ],
  [
    "habits",
    "Help is there to quit",
    "Quitting tobacco is hard; ask a doctor for support and try again if you slip.",
    "ছাড়তে সাহায্য আছে",
    "তামাক ছাড়া কঠিন; ডাক্তারের সাহায্য নিন এবং ভুল হলে আবার চেষ্টা করুন।",
  ],
  [
    "habits",
    "Avoid alcohol",
    "Alcohol harms the liver and heart; the less, the better.",
    "মদ এড়িয়ে চলুন",
    "মদ লিভার ও হৃদয়ের ক্ষতি করে; যত কম, তত ভালো।",
  ],
  [
    "habits",
    "Take medicines as prescribed",
    "Take medicines exactly as your doctor said, and finish the full course of antibiotics.",
    "ওষুধ নিয়মমতো খান",
    "ডাক্তার যেভাবে বলেছেন ঠিক সেভাবে ওষুধ খান এবং অ্যান্টিবায়োটিকের পুরো কোর্স শেষ করুন।",
  ],
  [
    "habits",
    "No antibiotics without a prescription",
    "Do not buy antibiotics without a prescription; wrong use makes them stop working.",
    "প্রেসক্রিপশন ছাড়া অ্যান্টিবায়োটিক নয়",
    "প্রেসক্রিপশন ছাড়া অ্যান্টিবায়োটিক কিনবেন না; ভুল ব্যবহারে এগুলো কাজ করা বন্ধ করে দেয়।",
  ],
  [
    "habits",
    "Check the expiry date",
    "Check the expiry date and seal before buying or taking any medicine.",
    "মেয়াদ দেখে নিন",
    "যেকোনো ওষুধ কেনা বা খাওয়ার আগে মেয়াদ ও সিল দেখে নিন।",
  ],

  // Check-ups (6)
  [
    "checkups",
    "Check your blood pressure",
    "Adults should check their blood pressure at least once a year; high BP often has no signs.",
    "রক্তচাপ মাপুন",
    "প্রাপ্তবয়স্কদের বছরে অন্তত একবার রক্তচাপ মাপা উচিত; উচ্চ রক্তচাপের অনেক সময় কোনো লক্ষণ থাকে না।",
  ],
  [
    "checkups",
    "Check your blood sugar",
    "If diabetes runs in your family, ask a doctor about a blood sugar test.",
    "রক্তে শর্করা পরীক্ষা",
    "পরিবারে ডায়াবেটিস থাকলে রক্তে শর্করা পরীক্ষার কথা ডাক্তারকে জিজ্ঞেস করুন।",
  ],
  [
    "checkups",
    "Keep up with vaccines",
    "Make sure children get all their EPI vaccines on time.",
    "টিকা সময়মতো দিন",
    "শিশুরা যেন সময়মতো ইপিআই-এর সব টিকা পায় তা নিশ্চিত করুন।",
  ],
  [
    "checkups",
    "Check-ups in pregnancy",
    "A pregnant woman should have at least four check-ups with a trained health worker.",
    "গর্ভকালীন চেকআপ",
    "গর্ভবতী নারীর প্রশিক্ষিত স্বাস্থ্যকর্মীর কাছে অন্তত চারবার চেকআপ করানো উচিত।",
  ],
  [
    "checkups",
    "Look after your eyes",
    "If you have trouble reading or seeing far, get your eyes checked.",
    "চোখের যত্ন নিন",
    "পড়তে বা দূরে দেখতে সমস্যা হলে চোখ পরীক্ষা করান।",
  ],
  [
    "checkups",
    "See a dentist",
    "Visit a dentist if you have tooth pain, bleeding gums or bad breath that does not go away.",
    "দাঁতের ডাক্তার দেখান",
    "দাঁতে ব্যথা, মাড়ি থেকে রক্ত পড়া বা না-যাওয়া মুখের দুর্গন্ধ হলে দাঁতের ডাক্তার দেখান।",
  ],

  // Season (6)
  [
    "season",
    "Stop mosquitoes breeding",
    "Empty standing water in pots, tyres and flower tubs every few days to prevent dengue.",
    "মশার বংশবৃদ্ধি ঠেকান",
    "ডেঙ্গু ঠেকাতে কয়েকদিন পরপর টব, টায়ার ও পাত্রে জমে থাকা পানি ফেলে দিন।",
  ],
  [
    "season",
    "Beat the heat",
    "In very hot weather, stay in the shade at midday, drink water and wear light clothes.",
    "গরম থেকে বাঁচুন",
    "প্রচণ্ড গরমে দুপুরে ছায়ায় থাকুন, পানি পান করুন এবং হালকা কাপড় পরুন।",
  ],
  [
    "season",
    "Keep warm in winter",
    "Keep babies and older people warm on cold nights, with their head and feet covered.",
    "শীতে উষ্ণ থাকুন",
    "শীতের রাতে শিশু ও বয়স্কদের মাথা ও পা ঢেকে উষ্ণ রাখুন।",
  ],
  [
    "season",
    "Stay safe in floods",
    "During floods, drink only safe water and keep children away from flood water.",
    "বন্যায় নিরাপদ থাকুন",
    "বন্যার সময় শুধু নিরাপদ পানি পান করুন এবং শিশুদের বন্যার পানি থেকে দূরে রাখুন।",
  ],
  [
    "season",
    "Wear a mask in dust and smoke",
    "On days with heavy dust or bad air, a mask helps protect your lungs.",
    "ধুলা-ধোঁয়ায় মাস্ক পরুন",
    "বেশি ধুলা বা খারাপ বাতাসের দিনে মাস্ক ফুসফুস রক্ষায় সাহায্য করে।",
  ],
  [
    "season",
    "Shelter from lightning",
    "During a thunderstorm, stay indoors and away from open fields, trees and water.",
    "বজ্রপাতে নিরাপদ আশ্রয়",
    "বজ্রঝড়ের সময় ঘরে থাকুন এবং খোলা মাঠ, গাছ ও পানি থেকে দূরে থাকুন।",
  ],
];

export const TIPS: Tip[] = ROWS.map(
  ([cat, enTitle, enText, bnTitle, bnText], i) => ({
    id: i + 1,
    cat,
    en: { title: enTitle, text: enText },
    bn: { title: bnTitle, text: bnText },
  }),
);

/** The day number in Bangladesh time (UTC+6, no daylight saving), so the tip changes at midnight in Dhaka. */
export function dhakaDay(now: Date): number {
  return Math.floor((now.getTime() + 6 * 60 * 60 * 1000) / 86_400_000);
}

/** Today's tip: a new one each day, going through all 100 before any repeats. */
export function tipForDate(now: Date): Tip {
  const n = TIPS.length;
  return TIPS[((dhakaDay(now) % n) + n) % n];
}
