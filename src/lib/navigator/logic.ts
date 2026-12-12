/**
 * BiLuna Navigator rules shared by the page and the server. The database checks the same things again; these give
 * plain messages before anything is sent.
 */
import type { CareKind } from "./places";

/** Bangladesh's national emergency number (police, fire service, ambulance). Free, any time. */
export const EMERGENCY_NUMBER = "999";

export const NAV_TABS = ["find", "emergency", "doctors", "mine"] as const;
export type NavTab = (typeof NAV_TABS)[number];
export const parseNavTab = (v: unknown): NavTab =>
  (NAV_TABS as readonly string[]).includes(String(v)) ? (v as NavTab) : "find";

export const DAY_PARTS = ["morning", "afternoon", "evening", "any"] as const;
export type DayPart = (typeof DAY_PARTS)[number];
export const MODES = ["in_person", "online"] as const;
export type Mode = (typeof MODES)[number];
export type AppointmentStatus =
  "requested" | "confirmed" | "declined" | "cancelled";

export type Appointment = {
  id: string;
  doctorId: string;
  doctorName: string;
  specialty: string | null;
  workplace: string | null;
  reason: string;
  preferredDay: string;
  preferredPart: DayPart;
  mode: Mode;
  status: AppointmentStatus;
  confirmedFor: string | null;
  doctorNote: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DoctorRequest = Omit<
  Appointment,
  "doctorId" | "doctorName" | "specialty" | "workplace"
> & { patientName: string };

export type SavedPlace = {
  id: string;
  kind: CareKind | "doctor";
  ref: string;
  name: string;
  address: string | null;
  phone: string | null;
  lat: number | null;
  lon: number | null;
  emergency: boolean;
  savedAt: string;
};

export type NavPrefs = { area: string | null; wheelchair: boolean };

/** Today's date in Dhaka as YYYY-MM-DD. */
export function dhakaToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 6 * 3600_000).toISOString().slice(0, 10);
}

/** YYYY-MM-DD plus some days. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type RequestError =
  | "badReason"
  | "badDay"
  | "badPart"
  | "badMode"
  | "noDoctor"
  | "already"
  | "tooMany"
  | "limit"
  | "failed";

export type RequestInput = {
  doctorId: string;
  reason: string;
  day: string;
  part: string;
  mode: string;
};

/** Checks a request before it is sent: a reason of 5–500 characters, a day from today to 60 days ahead. */
export function checkRequest(
  input: RequestInput,
  today: string,
): { ok: true; value: RequestInput } | { ok: false; error: RequestError } {
  const reason = input.reason.replace(/\s+/g, " ").trim();
  if (!/^[0-9a-f-]{36}$/.test(input.doctorId))
    return { ok: false, error: "noDoctor" };
  if (reason.length < 5 || reason.length > 500)
    return { ok: false, error: "badReason" };
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.day) ||
    input.day < today ||
    input.day > addDays(today, 60)
  )
    return { ok: false, error: "badDay" };
  if (!(DAY_PARTS as readonly string[]).includes(input.part))
    return { ok: false, error: "badPart" };
  if (!(MODES as readonly string[]).includes(input.mode))
    return { ok: false, error: "badMode" };
  return { ok: true, value: { ...input, reason } };
}

/** The database's refusal codes as the page's error names. */
export function requestError(code: string | undefined): RequestError {
  const map: Record<string, RequestError> = {
    bad_reason: "badReason",
    bad_day: "badDay",
    bad_part: "badPart",
    bad_mode: "badMode",
    no_doctor: "noDoctor",
    already_requested: "already",
    too_many: "tooMany",
    limit: "limit",
  };
  return (code && map[code]) || "failed";
}

export type AnswerError = "badTime" | "badNote" | "notFound" | "failed";

/**
 * A doctor's confirmed time from the form's date and time (Dhaka time) as an ISO time, or null when it is not between
 * now and 90 days ahead.
 */
export function confirmTime(
  date: string,
  time: string,
  now: Date = new Date(),
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time))
    return null;
  const at = new Date(`${date}T${time}:00+06:00`);
  if (Number.isNaN(at.getTime())) return null;
  if (
    at.getTime() <= now.getTime() ||
    at.getTime() > now.getTime() + 90 * 86400_000
  )
    return null;
  return at.toISOString();
}

/** Requests whose news the patient has not seen yet: answered by the doctor after `seenAt`. */
export function newsSince(
  list: readonly Appointment[],
  seenAt: string | null,
): Appointment[] {
  return list.filter(
    (a) =>
      (a.status === "confirmed" || a.status === "declined") &&
      (!seenAt || a.updatedAt > seenAt),
  );
}

/** Open requests first (waiting, then confirmed by date), then the rest, newest first. */
export function sortJourney(list: readonly Appointment[]): Appointment[] {
  const rank = (a: Appointment) =>
    a.status === "confirmed" ? 0 : a.status === "requested" ? 1 : 2;
  return [...list].sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r) return r;
    if (a.status === "confirmed" && b.status === "confirmed")
      return (a.confirmedFor ?? "").localeCompare(b.confirmedFor ?? "");
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

/** Is a confirmed appointment already in the past? */
export const isPast = (
  a: Pick<Appointment, "confirmedFor">,
  now: Date = new Date(),
) => !!a.confirmedFor && new Date(a.confirmedFor).getTime() < now.getTime();
