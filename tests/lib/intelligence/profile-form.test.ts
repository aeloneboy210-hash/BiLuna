import { parseProfileForm } from "@/lib/intelligence/profile-form";

const form = (v: Record<string, string>) => ({
  get: (k: string) => (k in v ? v[k] : null),
});

const EMPTY_MORE = {
  sex: null,
  heightCm: null,
  weightKg: null,
  pregnancy: null,
  smoking: null,
  chewing: null,
  alcohol: null,
  activity: null,
  sleepHours: null,
  diet: null,
  surgeries: null,
  familyHistory: null,
  disabilities: null,
  vaccinations: null,
  occupation: null,
  district: null,
};

test("a filled form is read and trimmed", () => {
  expect(
    parseProfileForm(
      form({
        age: " 34 ",
        bloodGroup: "B+",
        allergies: " Penicillin ",
        conditions: "",
        medicines: "Inhaler",
      }),
    ),
  ).toEqual({
    ok: true,
    profile: {
      ...EMPTY_MORE,
      age: 34,
      bloodGroup: "B+",
      allergies: "Penicillin",
      conditions: null,
      medicines: "Inhaler",
    },
  });
});

test.each([["-1"], ["121"], ["3.5"], ["abc"]])("age %s is refused", (age) => {
  expect(parseProfileForm(form({ age }))).toEqual({ ok: false });
});

test("an unknown blood group is refused", () => {
  expect(parseProfileForm(form({ bloodGroup: "Z+" }))).toEqual({ ok: false });
});

test("text over 200 characters is refused", () => {
  expect(parseProfileForm(form({ allergies: "a".repeat(201) }))).toEqual({
    ok: false,
  });
});

test("an empty form is a valid, empty profile", () => {
  expect(parseProfileForm(form({}))).toEqual({
    ok: true,
    profile: {
      ...EMPTY_MORE,
      age: null,
      bloodGroup: null,
      allergies: null,
      conditions: null,
      medicines: null,
    },
  });
});

test("the fuller profile questions are read", () => {
  const r = parseProfileForm(
    form({
      sex: "female",
      heightCm: "158",
      weightKg: "61.5",
      pregnancy: "no",
      smoking: "never",
      chewing: "former",
      alcohol: "never",
      activity: "medium",
      sleepHours: "7",
      familyHistory: " Diabetes (mother) ",
      district: "Rangpur",
    }),
  );
  expect(r).toMatchObject({
    ok: true,
    profile: {
      sex: "female",
      heightCm: 158,
      weightKg: 61.5,
      pregnancy: "no",
      smoking: "never",
      chewing: "former",
      alcohol: "never",
      activity: "medium",
      sleepHours: 7,
      familyHistory: "Diabetes (mother)",
      district: "Rangpur",
      surgeries: null,
    },
  });
});

test.each([
  ["sex", "robot"],
  ["pregnancy", "maybe"],
  ["smoking", "lots"],
  ["alcohol", "x"],
  ["activity", "x"],
  ["heightCm", "20"],
  ["heightCm", "400"],
  ["weightKg", "0"],
  ["weightKg", "500"],
  ["sleepHours", "25"],
  ["district", "a".repeat(61)],
  ["occupation", "a".repeat(81)],
  ["diet", "a".repeat(121)],
  ["surgeries", "a".repeat(201)],
])("%s = %s is refused", (k, v) => {
  expect(parseProfileForm(form({ [k]: v }))).toEqual({ ok: false });
});
