import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

/** Economics reads and writes against a stand-in database with the real function and argument names (0042). */
const SIGNATURES: Record<string, string[]> = {
  add_health_expense: ["p_day", "p_kind", "p_amount", "p_note"],
  admin_ledger: [],
  add_ledger_entry: [
    "p_day",
    "p_direction",
    "p_category",
    "p_amount",
    "p_note",
  ],
  delete_ledger_entry: ["p_id"],
  admin_free_usage: ["p_days"],
};
let replies: Record<
  string,
  { data?: unknown; error?: { message: string } | null }
> = {};
const calls: { fn: string; args: Record<string, unknown> }[] = [];
let upserted: Record<string, unknown> | null = null;
const client = {
  rpc: async (fn: string, args: Record<string, unknown> = {}) => {
    const expected = SIGNATURES[fn];
    if (!expected) throw new Error(`no such database function: ${fn}`);
    expect(Object.keys(args).sort()).toEqual([...expected].sort());
    calls.push({ fn, args });
    return {
      data: replies[fn]?.data ?? null,
      error: replies[fn]?.error ?? null,
    };
  },
  auth: { getUser: async () => ({ data: { user: { id: "me" } } }) },
  from: (table: string) => ({
    upsert: async (row: Record<string, unknown>) => {
      upserted = { table, ...row };
      return { error: null };
    },
  }),
};
vi.mock("@/lib/health/chat-store", () => ({ db: async () => client }));
vi.mock("@/lib/medicine/store", () => ({
  listPurchases: async () => [
    {
      id: "x",
      medicineId: null,
      item: "Napa",
      boughtOn: "2026-12-01",
      quantity: 10,
      price: 12,
      pharmacy: "",
    },
  ],
  searchPackPrices: async () => [
    {
      name: "Napa 500mg Tablet",
      mrp: 12,
      source: "ePharma Bangladesh online listing",
      seenOn: "2026-12-12",
    },
  ],
  searchPrices: async () => [
    {
      item: "napa 500mg",
      people: 4,
      purchases: 6,
      typical: 1.2,
      low: 1,
      high: 1.5,
    },
  ],
}));
vi.mock("@/lib/pharmacy/store", () => ({
  searchStock: async () => [
    {
      pharmacy: {
        id: "p",
        name: "Lazz Pharma",
        area: "Mirpur",
        address: "x",
        phone: "017",
      },
      name: "Napa 500",
      unit: "strip",
      price: 12,
      inStock: true,
      updatedAt: "2026-12-10T00:00:00Z",
    },
    {
      pharmacy: {
        id: "p",
        name: "Lazz Pharma",
        area: "Mirpur",
        address: "x",
        phone: null,
      },
      name: "Napa Extra",
      unit: null,
      price: null,
      inStock: true,
      updatedAt: "u",
    },
  ],
}));

const S = await import("@/lib/economics/store");

beforeEach(() => {
  replies = {};
  calls.length = 0;
  upserted = null;
});

describe("economics store", () => {
  it("prices from three sources stay labelled; a pharmacy line without a price is left out", async () => {
    const lines = (await S.medicinePrices("napa"))!;
    expect(lines.map((l) => l.kind)).toEqual([
      "confirmed",
      "printed",
      "reported",
    ]);
    expect(lines[0]).toMatchObject({
      price: 12,
      source: "Lazz Pharma",
      pharmacy: { inStock: true },
    });
    expect(lines[2]).toMatchObject({ people: 4, date: null });
  });
  it("an expense is sent with the database names, and refusals become plain errors", async () => {
    expect(
      await S.addExpense({
        day: "2026-12-12",
        kind: "test",
        amount: 450,
        note: "",
      }),
    ).toEqual({ ok: true });
    expect(calls[0].args).toEqual({
      p_day: "2026-12-12",
      p_kind: "test",
      p_amount: 450,
      p_note: "",
    });
    replies.add_health_expense = { error: { message: "bad_day" } };
    expect(
      await S.addExpense({
        day: "2026-12-12",
        kind: "test",
        amount: 450,
        note: "",
      }),
    ).toEqual({ ok: false, error: "badDay" });
  });
  it("medicine costs come from purchase records", async () => {
    expect(await S.medicineCosts()).toEqual([
      { day: "2026-12-01", amount: 12 },
    ]);
  });
  it("the budget is saved as the signed-in person", async () => {
    expect(await S.saveBudget(3000)).toBe(true);
    expect(upserted).toMatchObject({
      table: "health_budget",
      owner_id: "me",
      monthly: 3000,
    });
  });
  it("finances: refused means null; entries are shaped for the screen", async () => {
    replies.admin_ledger = { error: { message: "not_admin" } };
    expect(await S.adminLedger()).toBeNull();
    replies.admin_ledger = {
      data: [
        {
          id: "3",
          day: "2026-12-01",
          direction: "out",
          category: "domain",
          amount: "1200.00",
          note: "",
        },
      ],
    };
    expect(await S.adminLedger()).toEqual([
      {
        id: 3,
        day: "2026-12-01",
        direction: "out",
        category: "domain",
        amount: 1200,
        note: "",
      },
    ]);
    replies.admin_free_usage = {
      data: [{ day: "2026-12-12", people: 3, messages: 40 }],
    };
    expect(await S.freeUsage(14)).toEqual([
      { day: "2026-12-12", people: 3, messages: 40 },
    ]);
  });
});
