import { dhakaDay, tipForDate, TIPS } from "@/lib/wellness/tips";

test("there are exactly 100 tips, each with English and Bangla words", () => {
  expect(TIPS).toHaveLength(100);
  for (const t of TIPS) {
    expect(t.en.title.trim()).not.toBe("");
    expect(t.en.text.trim()).not.toBe("");
    expect(t.bn.title.trim()).not.toBe("");
    expect(t.bn.text.trim()).not.toBe("");
  }
  expect(new Set(TIPS.map((t) => t.id)).size).toBe(100);
  expect(new Set(TIPS.map((t) => t.en.title)).size).toBe(100);
});

test("Bangla uses আপনি, never তুমি", () => {
  for (const t of TIPS)
    expect(`${t.bn.title} ${t.bn.text}`).not.toMatch(/তুমি|তোমার|তোমাকে|তুই|তোর/);
});

test("no tip gives a medicine dose or a diagnosis", () => {
  for (const t of TIPS)
    expect(t.en.text).not.toMatch(
      /\b\d+\s?mg\b|you have [a-z]+ disease|diagnos/i,
    );
});

test("the tip changes at midnight Bangladesh time", () => {
  // 17:59 UTC = 23:59 in Dhaka on 13 Dec; 18:00 UTC = 00:00 on 14 Dec
  const before = new Date("2026-12-13T17:59:00Z");
  const after = new Date("2026-12-13T18:00:00Z");
  expect(dhakaDay(after)).toBe(dhakaDay(before) + 1);
  expect(tipForDate(after).id).not.toBe(tipForDate(before).id);
  expect(tipForDate(new Date("2026-12-13T06:00:00Z")).id).toBe(
    tipForDate(before).id,
  );
});

test("all 100 tips show over 100 days before any repeats", () => {
  const start = new Date("2026-12-14T00:00:00Z").getTime();
  const seen = new Set<number>();
  for (let d = 0; d < 100; d++)
    seen.add(tipForDate(new Date(start + d * 86_400_000)).id);
  expect(seen.size).toBe(100);
  expect(tipForDate(new Date(start + 100 * 86_400_000)).id).toBe(
    tipForDate(new Date(start)).id,
  );
});
