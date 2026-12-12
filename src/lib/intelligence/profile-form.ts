import {
  ACTIVITY,
  ALCOHOL,
  PREGNANCY,
  SEXES,
  USE_LEVELS,
  type HealthProfile,
  type ProfileMore,
} from "@/lib/health/profile-prompt";

export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

type FormLike = { get: (key: string) => unknown };
export type ProfileInput = Omit<HealthProfile, "useInChat"> & ProfileMore;

/** The free-text fields and their longest length (the database's limits). */
export const TEXT_FIELDS = {
  allergies: 200,
  conditions: 200,
  medicines: 200,
  surgeries: 200,
  familyHistory: 200,
  disabilities: 200,
  vaccinations: 200,
  diet: 120,
  occupation: 80,
  district: 60,
} as const;
type TextField = keyof typeof TEXT_FIELDS;

/** Reads the profile form. Mirrors the database's checks so a bad value gets a clear message. Every field is optional. */
export function parseProfileForm(
  form: FormLike,
): { ok: true; profile: ProfileInput } | { ok: false } {
  const text = (key: string) => {
    const v = form.get(key);
    return typeof v === "string" ? v.trim() : "";
  };
  const whole = (
    key: string,
    min: number,
    max: number,
  ): number | null | "bad" => {
    const s = text(key);
    if (!s) return null;
    if (!/^\d{1,3}$/.test(s)) return "bad";
    const n = Number(s);
    return n < min || n > max ? "bad" : n;
  };
  const pick = <T extends string>(
    key: string,
    list: readonly T[],
  ): T | null | "bad" => {
    const s = text(key);
    if (!s) return null;
    return (list as readonly string[]).includes(s) ? (s as T) : "bad";
  };

  const age = whole("age", 0, 120);
  const heightCm = whole("heightCm", 40, 250);
  const sleepHours = whole("sleepHours", 0, 24);
  const weightText = text("weightKg");
  let weightKg: number | null | "bad" = null;
  if (weightText) {
    weightKg =
      /^\d{1,3}(\.\d)?$/.test(weightText) &&
      Number(weightText) >= 1 &&
      Number(weightText) <= 300
        ? Number(weightText)
        : "bad";
  }
  const blood = text("bloodGroup");
  if (blood && !(BLOOD_GROUPS as readonly string[]).includes(blood))
    return { ok: false };
  const sex = pick("sex", SEXES);
  const pregnancy = pick("pregnancy", PREGNANCY);
  const smoking = pick("smoking", USE_LEVELS);
  const chewing = pick("chewing", USE_LEVELS);
  const alcohol = pick("alcohol", ALCOHOL);
  const activity = pick("activity", ACTIVITY);
  if (
    [
      age,
      heightCm,
      sleepHours,
      weightKg,
      sex,
      pregnancy,
      smoking,
      chewing,
      alcohol,
      activity,
    ].includes("bad")
  )
    return { ok: false };

  const values = {} as Record<TextField, string | null>;
  for (const [f, max] of Object.entries(TEXT_FIELDS) as [TextField, number][]) {
    const v = text(f);
    if (v.length > max) return { ok: false };
    values[f] = v || null;
  }

  return {
    ok: true,
    profile: {
      age: age as number | null,
      bloodGroup: blood || null,
      sex: sex as ProfileMore["sex"],
      heightCm: heightCm as number | null,
      weightKg: weightKg as number | null,
      pregnancy: pregnancy as ProfileMore["pregnancy"],
      smoking: smoking as ProfileMore["smoking"],
      chewing: chewing as ProfileMore["chewing"],
      alcohol: alcohol as ProfileMore["alcohol"],
      activity: activity as ProfileMore["activity"],
      sleepHours: sleepHours as number | null,
      ...values,
    },
  };
}
