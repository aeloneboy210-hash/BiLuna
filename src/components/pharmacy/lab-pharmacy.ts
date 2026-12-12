import type { PharmacyHandlers } from "./handlers";
import type {
  DeskQuestion,
  InboxRequest,
  MyQuestion,
  MyRequest,
  PharmacyChoice,
  RequestItem,
  StockHit,
  StockItem,
} from "@/lib/pharmacy/logic";
import { cleanQuestion } from "@/lib/pharmacy/logic";
import { dgdaKey } from "@/lib/dgda/logic";

/**
 * The pharmacy connection for the no-sign-in preview page: a made-up pharmacist and made-up pharmacies, kept in
 * this browser tab only. A question gets a sample answer a few seconds later, and a list gets a sample answer from
 * the pharmacy; "Check for replies" / "Check for answers" shows them, as on the real page. Nothing is sent anywhere.
 */

export const LAB_PHARMACIES: PharmacyChoice[] = [
  {
    id: "00000000-0000-4000-8000-0000000000c1",
    name: "Sample Pharmacy (demo)",
    area: "Dhanmondi",
    address: "Road 7, Dhanmondi, Dhaka",
    phone: null,
  },
  {
    id: "00000000-0000-4000-8000-0000000000c2",
    name: "Sample Corner Pharmacy (demo)",
    area: "Mirpur",
    address: "Section 10, Mirpur, Dhaka",
    phone: null,
  },
];

const SAMPLE_REPLY = {
  en: "This is a sample reply for the demo. On a real BiLuna account, a pharmacist checked by BiLuna answers your question here. A pharmacist's advice does not replace your doctor.",
  bn: "এটি ডেমোর জন্য একটি নমুনা উত্তর। আসল বিলুনা অ্যাকাউন্টে বিলুনার যাচাই করা একজন ফার্মাসিস্ট এখানে আপনার প্রশ্নের উত্তর দেন। ফার্মাসিস্টের পরামর্শ আপনার ডাক্তারের বিকল্প নয়।",
};

const DELAY = 4000;
const now = () => new Date().toISOString();
const code = () =>
  Array.from(
    { length: 6 },
    () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)],
  ).join("");

export function makeLabPharmacy(lang: "en" | "bn"): PharmacyHandlers {
  let questions: MyQuestion[] = [];
  let requests: MyRequest[] = [];
  let nextItem = 100;
  let desk: DeskQuestion[] = sampleDesk();
  let inbox: InboxRequest[] = sampleInbox();
  let stock: StockItem[] = sampleStock();
  let nextStock = 100;

  const copy = <T>(x: T): T => structuredClone(x);
  const later = (fn: () => void) => setTimeout(fn, DELAY);

  return {
    async ask(question, medicines, askLang) {
      const q = cleanQuestion(question);
      if (!q) return { ok: false, error: "badQuestion" };
      if (questions.filter((x) => x.status !== "closed").length >= 3)
        return { ok: false, error: "limit" };
      const id = crypto.randomUUID();
      questions = [
        {
          id,
          question: q,
          medicines: medicines ?? [],
          status: "waiting",
          pharmacistName: null,
          createdAt: now(),
          lastAt: now(),
          messages: [],
        },
        ...questions,
      ];
      later(() => {
        questions = questions.map((x) =>
          x.id === id && x.status === "waiting"
            ? {
                ...x,
                status: "open",
                pharmacistName: "Nadia (sample)",
                lastAt: now(),
                messages: [
                  ...x.messages,
                  {
                    fromPharmacist: true,
                    body: SAMPLE_REPLY[askLang ?? lang],
                    at: now(),
                  },
                ],
              }
            : x,
        );
      });
      return { ok: true, list: copy(questions) };
    },
    async reply(id, body) {
      const q = questions.find((x) => x.id === id);
      if (!q) return { ok: false, error: "failed" };
      if (q.status === "closed") return { ok: false, error: "closed" };
      questions = questions.map((x) =>
        x.id === id
          ? {
              ...x,
              lastAt: now(),
              messages: [
                ...x.messages,
                { fromPharmacist: false, body, at: now() },
              ],
            }
          : x,
      );
      return { ok: true, list: copy(questions) };
    },
    async close(id) {
      questions = questions.map((x) =>
        x.id === id ? { ...x, status: "closed" } : x,
      );
      return copy(questions);
    },
    async remove(id) {
      questions = questions.filter((x) => x.id !== id);
      return copy(questions);
    },
    async refreshQuestions() {
      return copy(questions);
    },
    async send(pharmacy, items, note) {
      const ph = LAB_PHARMACIES.find((p) => p.id === pharmacy);
      if (!ph) return { ok: false, error: "noPharmacy" };
      if (
        requests.filter((r) => ["sent", "answered", "ready"].includes(r.status))
          .length >= 5
      )
        return { ok: false, error: "limit" };
      const id = crypto.randomUUID();
      const c = code();
      requests = [
        {
          id,
          pharmacy: {
            name: ph.name,
            area: ph.area,
            address: ph.address,
            phone: ph.phone,
          },
          code: c,
          note,
          status: "sent",
          createdAt: now(),
          updatedAt: now(),
          items: items.map((i) => ({
            id: nextItem++,
            name: i.name,
            amount: i.amount,
            answer: null,
            price: null,
          })),
        },
        ...requests,
      ];
      // The sample pharmacy has everything except the last line of a longer list, with made-up prices.
      later(() => {
        requests = requests.map((r) =>
          r.id === id && r.status === "sent"
            ? {
                ...r,
                status: "answered",
                updatedAt: now(),
                items: r.items.map((i, n) =>
                  r.items.length > 1 && n === r.items.length - 1
                    ? { ...i, answer: "no" }
                    : {
                        ...i,
                        answer: "have",
                        price: 20 + ((i.name.length * 7) % 90),
                      },
                ),
              }
            : r,
        );
      });
      return { ok: true, code: c, list: copy(requests) };
    },
    async cancel(id) {
      requests = requests.map((r) =>
        r.id === id ? { ...r, status: "cancelled", updatedAt: now() } : r,
      );
      return copy(requests);
    },
    async refreshRequests() {
      return copy(requests);
    },
    async deskReply(id, body) {
      const q = desk.find((x) => x.id === id);
      if (!q || q.status === "closed") return { ok: false, error: "closed" };
      desk = desk.map((x) =>
        x.id === id
          ? {
              ...x,
              status: "open",
              mine: true,
              lastAt: now(),
              messages: [
                ...x.messages,
                { fromPharmacist: true, body, at: now() },
              ],
            }
          : x,
      );
      return { ok: true, list: copy(desk) };
    },
    async deskClose(id) {
      desk = desk.map((x) => (x.id === id ? { ...x, status: "closed" } : x));
      return copy(desk);
    },
    async refreshDesk() {
      return copy(desk);
    },
    async answer(id, answers) {
      inbox = inbox.map((r) =>
        r.id === id
          ? {
              ...r,
              status: "answered",
              updatedAt: now(),
              items: r.items.map((i) => {
                const a = answers.find((x) => x.id === i.id);
                return a
                  ? {
                      ...i,
                      answer: a.answer,
                      price: a.answer === "have" ? a.price : null,
                    }
                  : i;
              }),
            }
          : r,
      );
      return { ok: true, list: copy(inbox) };
    },
    async move(id, status) {
      inbox = inbox.map((r) =>
        r.id === id ? { ...r, status, updatedAt: now() } : r,
      );
      return copy(inbox);
    },
    async refreshInbox() {
      return copy(inbox);
    },
    async searchStock(q) {
      const k = dgdaKey(q);
      if (k.length < 3) return [];
      return SAMPLE_STOCK_HITS.filter((h) => dgdaKey(h.name).includes(k)).sort(
        (a, b) => Number(b.inStock) - Number(a.inStock),
      );
    },
    async saveStock(id, item) {
      if (item.name.trim().length < 2) return { ok: false, error: "badName" };
      if (
        id === null &&
        stock.some(
          (x) =>
            dgdaKey(x.name) === dgdaKey(item.name) &&
            (x.unit ?? "") === (item.unit ?? ""),
        )
      )
        return { ok: false, error: "exists" };
      const row = {
        name: item.name.trim(),
        unit: item.unit,
        price: item.price,
        inStock: item.inStock,
        updatedAt: now(),
      };
      stock =
        id === null
          ? [...stock, { id: nextStock++, ...row }]
          : stock.map((x) => (x.id === id ? { ...x, ...row } : x));
      stock.sort((a, b) => a.name.localeCompare(b.name));
      return { ok: true, list: copy(stock) };
    },
    async deleteStock(id) {
      stock = stock.filter((x) => x.id !== id);
      return copy(stock);
    },
  };
}

/** The sample pharmacy's own stock list. */
export function sampleStock(): StockItem[] {
  const at = new Date(Date.now() - 2 * 3600_000).toISOString();
  return [
    {
      id: 1,
      name: "Napa 500 mg",
      unit: "strip of 10",
      price: 12,
      inStock: true,
      updatedAt: at,
    },
    {
      id: 2,
      name: "Seclo 20 mg",
      unit: "strip of 14",
      price: 70,
      inStock: true,
      updatedAt: at,
    },
    {
      id: 3,
      name: "Monas 10 mg",
      unit: "strip of 10",
      price: null,
      inStock: false,
      updatedAt: at,
    },
  ];
}

const at = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
/** What patients find in the demo: the two sample pharmacies' made-up lists. */
const SAMPLE_STOCK_HITS: StockHit[] = [
  {
    pharmacy: LAB_PHARMACIES[0],
    name: "Napa 500 mg",
    unit: "strip of 10",
    price: 12,
    inStock: true,
    updatedAt: at(2),
  },
  {
    pharmacy: LAB_PHARMACIES[0],
    name: "Seclo 20 mg",
    unit: "strip of 14",
    price: 70,
    inStock: true,
    updatedAt: at(2),
  },
  {
    pharmacy: LAB_PHARMACIES[1],
    name: "Napa Extra",
    unit: "strip of 10",
    price: 25,
    inStock: true,
    updatedAt: at(30),
  },
  {
    pharmacy: LAB_PHARMACIES[1],
    name: "Seclo 20 mg",
    unit: "strip of 14",
    price: null,
    inStock: false,
    updatedAt: at(30),
  },
  {
    pharmacy: LAB_PHARMACIES[1],
    name: "Ace Plus",
    unit: "strip of 10",
    price: 30,
    inStock: true,
    updatedAt: at(30),
  },
];

/** The sample pharmacist's desk: two waiting questions from made-up patients. */
export function sampleDesk(): DeskQuestion[] {
  return [
    {
      id: "00000000-0000-4000-8000-0000000000d1",
      question: "Can I take Napa 500 with Seclo 20 in the morning?",
      medicines: ["Napa 500 mg · 08:00, 21:00", "Seclo 20 mg · 07:30"],
      lang: "en",
      status: "waiting",
      mine: false,
      createdAt: new Date(Date.now() - 40 * 60000).toISOString(),
      lastAt: new Date(Date.now() - 40 * 60000).toISOString(),
      messages: [],
    },
    {
      id: "00000000-0000-4000-8000-0000000000d2",
      question: "সিরাপ খোলার পর কতদিন রাখা যায়?",
      medicines: [],
      lang: "bn",
      status: "waiting",
      mine: false,
      createdAt: new Date(Date.now() - 15 * 60000).toISOString(),
      lastAt: new Date(Date.now() - 15 * 60000).toISOString(),
      messages: [],
    },
  ];
}

/** The sample pharmacy's inbox: two lists from made-up patients. */
export function sampleInbox(): InboxRequest[] {
  let n = 1;
  const item = (name: string, amount: string): RequestItem => ({
    id: n++,
    name,
    amount,
    answer: null,
    price: null,
  });
  return [
    {
      id: "00000000-0000-4000-8000-0000000000e1",
      code: "K7M2QX",
      note: "I will come after 6 pm",
      status: "sent",
      createdAt: new Date(Date.now() - 25 * 60000).toISOString(),
      updatedAt: new Date(Date.now() - 25 * 60000).toISOString(),
      items: [
        item("Napa 500 mg", "10 tablets"),
        item("Seclo 20 mg", "14 capsules"),
      ],
    },
    {
      id: "00000000-0000-4000-8000-0000000000e2",
      code: "P4HT9B",
      note: null,
      status: "sent",
      createdAt: new Date(Date.now() - 5 * 60000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 60000).toISOString(),
      items: [item("Alatrol 10 mg", "10 tablets")],
    },
  ];
}
