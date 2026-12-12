/** Answers chosen from a list in the health profile. */
export const SEXES = ["female", "male", "other"] as const;
export const PREGNANCY = [
  "pregnant",
  "breastfeeding",
  "no",
  "not_sure",
] as const;
export const USE_LEVELS = ["never", "former", "current"] as const;
export const ALCOHOL = ["never", "sometimes", "often"] as const;
export const ACTIVITY = ["low", "medium", "high"] as const;

/** The fuller profile's extra answers (13 Dec). Every one is optional. */
export type ProfileMore = {
  sex: (typeof SEXES)[number] | null;
  heightCm: number | null;
  weightKg: number | null;
  pregnancy: (typeof PREGNANCY)[number] | null;
  smoking: (typeof USE_LEVELS)[number] | null;
  chewing: (typeof USE_LEVELS)[number] | null;
  alcohol: (typeof ALCOHOL)[number] | null;
  activity: (typeof ACTIVITY)[number] | null;
  sleepHours: number | null;
  diet: string | null;
  surgeries: string | null;
  familyHistory: string | null;
  disabilities: string | null;
  vaccinations: string | null;
  occupation: string | null;
  district: string | null;
};

/** A patient's saved health profile, as the app reads it. */
export type HealthProfile = {
  age: number | null;
  bloodGroup: string | null;
  allergies: string | null;
  conditions: string | null;
  medicines: string | null;
  useInChat: boolean;
} & Partial<ProfileMore>;

const clean = (v: string | number | null | undefined) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);

const WORDS: Record<string, string> = {
  pregnant: "pregnant",
  breastfeeding: "breastfeeding",
  no: "not pregnant or breastfeeding",
  not_sure: "not sure if pregnant",
  never: "never",
  former: "used to, has stopped",
  current: "yes, currently",
  sometimes: "sometimes",
  often: "often",
  low: "low",
  medium: "moderate",
  high: "high",
};

/** Body mass index from height and weight, one decimal, or null. */
export function bmi(
  heightCm: number | null | undefined,
  weightKg: number | null | undefined,
): number | null {
  if (!heightCm || !weightKg) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

/**
 * The profile as lines for BiLuna's instructions, or null when the patient has not allowed it
 * or nothing is filled in. Line breaks are flattened so a field cannot start a new line of instructions.
 */
export function profileForPrompt(p: HealthProfile | null): string | null {
  if (!p || !p.useInChat) return null;
  const choice = (v: string | null | undefined) => (v ? (WORDS[v] ?? v) : null);
  const b = bmi(p.heightCm, p.weightKg);
  const rows: [string, string | number | null | undefined][] = [
    ["Age", p.age],
    ["Sex", p.sex],
    ["Height", p.heightCm ? `${p.heightCm} cm` : null],
    ["Weight", p.weightKg ? `${p.weightKg} kg` : null],
    ["BMI (worked out from height and weight)", b],
    ["Blood group", p.bloodGroup],
    ["Pregnancy", choice(p.pregnancy)],
    ["Allergies", p.allergies],
    ["Conditions", p.conditions],
    ["Regular medicines", p.medicines],
    ["Past operations or hospital stays", p.surgeries],
    ["Family health history", p.familyHistory],
    ["Disabilities", p.disabilities],
    ["Vaccinations", p.vaccinations],
    ["Smoking", choice(p.smoking)],
    ["Chewing betel leaf, jorda or gul", choice(p.chewing)],
    ["Alcohol", choice(p.alcohol)],
    ["Physical activity", choice(p.activity)],
    [
      "Usual sleep",
      p.sleepHours !== null && p.sleepHours !== undefined
        ? `${p.sleepHours} hours a night`
        : null,
    ],
    ["Diet", p.diet],
    ["Work", p.occupation],
    ["District", p.district],
  ];
  const lines = rows
    .filter(([, v]) => clean(v))
    .map(([k, v]) => `- ${k}: ${clean(v)}`);
  return lines.length ? lines.join("\n") : null;
}

/** How many profile answers are filled in (out of 21), to invite people to complete it. */
export function profileFilled(p: HealthProfile | null): number {
  if (!p) return 0;
  const { useInChat: _consent, ...rest } = p;
  void _consent;
  return Object.values(rest).filter(
    (v) => v !== null && v !== undefined && String(v).trim() !== "",
  ).length;
}
