import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

/** Economics and the owner's finances page rendered to HTML in English and Bangla. */
import { createElement } from "react";
import { renderToString } from "react-dom/server";

let lang: "en" | "bn" = "en";
let ledger: unknown = [];
vi.mock("@/lib/auth/require-portal", () => ({
  requirePortal: async () => ({
    role: "patient",
    displayName: "Amina",
    isDemo: false,
    consented: true,
    lang: null,
    twoStep: false,
    needsTwoStep: false,
  }),
  requireSignedIn: async () => ({
    role: "patient",
    displayName: "Owner",
    isDemo: false,
    consented: true,
    lang: null,
    twoStep: true,
    needsTwoStep: false,
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
  notFound: () => {
    throw new Error("not found");
  },
  useRouter: () => ({ refresh: () => {}, replace: () => {} }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/i18n/server", async () => {
  const { dictionaries } = await import("@/lib/i18n/dictionaries");
  return { getDict: async () => ({ dict: dictionaries[lang], lang }) };
});
vi.mock("@/lib/security/store", () => ({ isAdminAccount: async () => false }));
vi.mock("@/lib/economics/store", () => ({
  myExpenses: async () => [
    {
      id: "e1",
      spentOn: new Date().toISOString().slice(0, 10),
      kind: "test",
      amount: 450,
      note: "CBC at UHC",
    },
  ],
  medicineCosts: async () => [
    { day: new Date().toISOString().slice(0, 10), amount: 50 },
  ],
  myBudget: async () => 3000,
  adminLedger: async () => ledger,
  freeUsage: async () => [{ day: "2026-12-12", people: 3, messages: 41 }],
}));

import { dictionaries } from "@/lib/i18n/dictionaries";
import { PROGRAMS } from "@/lib/economics/assistance";
import EconomicsPage from "@/app/(portal)/patient/economics/page";
import FinancesPage from "@/app/(site)/admin/finances/page";

const text = (s: string) =>
  s
    .replace(/<!-- -->/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"');

describe.each(["en", "bn"] as const)("in %s", (l) => {
  const t = dictionaries[l].economics;
  beforeEach(() => {
    lang = l;
    ledger = [];
  });
  it("the Economics page: three parts, expenses with medicines added, the budget, and sourced help programs", async () => {
    const out = text(
      renderToString(
        (await EconomicsPage({
          searchParams: Promise.resolve({}),
        })) as ReturnType<typeof createElement>,
      ),
    );
    for (const tab of Object.values(t.tabs)) expect(out).toContain(tab);
    expect(out).toContain(t.prices.intro);
    expect(out).toContain("CBC at UHC");
    expect(out).toContain(t.expenses.medicineNote);
    expect(out).toContain(t.expenses.kinds.medicine);
    expect(out).toContain(t.help.warning);
    expect(out).toContain(t.help.noFee);
    for (const p of PROGRAMS) expect(out).toContain(p.name[l]);
    expect(out).toContain(PROGRAMS[0].sources[0].url);
    expect(out).toContain(t.later);
  });
  it("the owner's finances page: empty record says ৳ 0, usage totals, free plans", async () => {
    const out = text(
      renderToString(
        (await FinancesPage()) as ReturnType<typeof createElement>,
      ),
    );
    expect(out).toContain(t.finances.title);
    expect(out).toContain(t.finances.ledger.none);
    expect(out).toContain(t.finances.usage.title);
    expect(out).toContain(t.finances.plans.rule);
  });
  it('anyone else gets "not found"', async () => {
    ledger = null;
    await expect(FinancesPage()).rejects.toThrow("not found");
  });
});

describe("both languages have every Economics word", () => {
  const keys = (o: unknown, p = ""): string[] =>
    o && typeof o === "object"
      ? Object.entries(o).flatMap(([k, v]) =>
          typeof v === "string" ? [`${p}${k}`] : keys(v, `${p}${k}.`),
        )
      : [];
  it("same keys, Bangla uses আপনি", () => {
    expect(keys(dictionaries.bn.economics).sort()).toEqual(
      keys(dictionaries.en.economics).sort(),
    );
    expect(JSON.stringify(dictionaries.bn.economics)).not.toMatch(/তুমি|তোমার/);
  });
});
