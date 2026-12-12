import { describe, expect, it } from "vitest";
import {
  CHECKED_ON,
  filterPrograms,
  PROGRAMS,
} from "@/lib/economics/assistance";
import {
  budgetState,
  checkExpense,
  expenseError,
  ledgerMonths,
  monthlyTotals,
  parseAmount,
  parseEconTab,
  taka,
} from "@/lib/economics/logic";

describe("amounts", () => {
  it("reads taka in English or Bangla digits, with commas or the taka sign", () => {
    expect(parseAmount("1,250")).toBe(1250);
    expect(parseAmount("১২৫০")).toBe(1250);
    expect(parseAmount("৳ 99.50")).toBe(99.5);
    expect(parseAmount("500 tk")).toBe(500);
    expect(parseAmount("৫০০ টাকা")).toBe(500);
  });
  it("refuses nothing, zero, negatives, words and huge numbers", () => {
    for (const bad of ["", "0", "-5", "abc", "12.345", "999999999"])
      expect(parseAmount(bad)).toBeNull();
  });
  it("shows taka in the reader’s digits", () => {
    expect(taka(1250, "en")).toBe("৳ 1,250");
    expect(taka(1250, "bn")).toContain("১");
  });
});

describe("a new expense", () => {
  const today = "2026-12-12";
  it("passes with a day up to today, a known kind and an amount", () => {
    expect(
      checkExpense(
        {
          day: "2026-12-12",
          kind: "test",
          amount: "450",
          note: "  CBC   test ",
        },
        today,
      ),
    ).toEqual({
      ok: true,
      value: { day: "2026-12-12", kind: "test", amount: 450, note: "CBC test" },
    });
  });
  it("refuses a future day, a very old day, medicines (they come from purchases) and a bad amount", () => {
    expect(
      checkExpense(
        { day: "2026-12-13", kind: "test", amount: "1", note: "" },
        today,
      ),
    ).toEqual({ ok: false, error: "badDay" });
    expect(
      checkExpense(
        { day: "2015-01-01", kind: "test", amount: "1", note: "" },
        today,
      ),
    ).toEqual({ ok: false, error: "badDay" });
    expect(
      checkExpense(
        { day: "2026-12-12", kind: "medicine", amount: "1", note: "" },
        today,
      ),
    ).toEqual({ ok: false, error: "badKind" });
    expect(
      checkExpense(
        { day: "2026-12-12", kind: "test", amount: "x", note: "" },
        today,
      ),
    ).toEqual({ ok: false, error: "badAmount" });
  });
  it("database refusals become plain errors", () => {
    expect(expenseError("limit")).toBe("limit");
    expect(expenseError("weird")).toBe("failed");
  });
});

describe("monthly totals and the budget", () => {
  const months = monthlyTotals(
    [
      { spentOn: "2026-12-02", kind: "doctor", amount: 500 },
      { spentOn: "2026-12-10", kind: "test", amount: 300.25 },
      { spentOn: "2026-11-20", kind: "transport", amount: 100 },
    ],
    [
      { day: "2026-12-05", amount: 120.5 },
      { day: "2026-10-01", amount: 80 },
    ],
  );
  it("adds typed expenses and medicine purchases per month, newest first", () => {
    expect(months.map((m) => m.month)).toEqual([
      "2026-12",
      "2026-11",
      "2026-10",
    ]);
    expect(months[0]).toMatchObject({
      total: 920.75,
      byKind: { doctor: 500, test: 300.25, medicine: 120.5 },
    });
    expect(months[2].byKind.medicine).toBe(80);
  });
  it("compares this month with the budget", () => {
    expect(budgetState(1000, 920.75)).toMatchObject({
      left: 79.25,
      over: false,
      percent: 92,
    });
    expect(budgetState(500, 920.75)).toMatchObject({
      over: true,
      left: -420.75,
    });
    expect(budgetState(null, 10)).toBeNull();
  });
});

describe("BiLuna's money record", () => {
  it("money in and out per month, with the running balance", () => {
    const m = ledgerMonths([
      { day: "2026-11-03", direction: "in", amount: 5000 },
      { day: "2026-11-20", direction: "out", amount: 1200 },
      { day: "2026-12-01", direction: "out", amount: 300 },
    ]);
    expect(m).toEqual([
      { month: "2026-12", moneyIn: 0, moneyOut: 300, balance: 3500 },
      { month: "2026-11", moneyIn: 5000, moneyOut: 1200, balance: 3800 },
    ]);
  });
  it("the tab in the address bar", () => {
    expect(parseEconTab("help")).toBe("help");
    expect(parseEconTab("x")).toBe("prices");
  });
});

describe("financial help programs", () => {
  it("every program has both languages, a way to apply and at least one https source", () => {
    for (const p of PROGRAMS) {
      for (const field of [p.name, p.forWho, p.gives, p.apply]) {
        expect(field.en.trim().length).toBeGreaterThan(3);
        expect(field.bn.trim().length).toBeGreaterThan(3);
        expect(field.bn).not.toMatch(/তুমি|তোমার/);
      }
      expect(p.sources.length).toBeGreaterThan(0);
      for (const s of p.sources) {
        expect(s.url.startsWith("https://")).toBe(true);
        expect(s.date === "" || /^\d{4}(-\d{2}-\d{2})?$/.test(s.date)).toBe(
          true,
        );
      }
    }
    expect(CHECKED_ON).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("help close to home comes first; filters keep that order", () => {
    expect(PROGRAMS[0].rural).toBe(true);
    expect(
      filterPrograms(PROGRAMS, "government", false).every(
        (p) => p.type === "government",
      ),
    ).toBe(true);
    expect(filterPrograms(PROGRAMS, "all", true).every((p) => p.rural)).toBe(
      true,
    );
    expect(new Set(PROGRAMS.map((p) => p.id)).size).toBe(PROGRAMS.length);
  });
  it("no program promises a fixed amount without saying where it comes from", () => {
    const dss = PROGRAMS.find((p) => p.id === "dss-six-diseases")!;
    expect(dss.gives.en).toContain("ask the office");
  });
});
