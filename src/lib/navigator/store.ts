import "server-only";
import { doctorsToShareWith } from "@/lib/consult/store";
import type { DoctorCard } from "@/lib/consult/doctors";
import { db } from "@/lib/health/chat-store";
import {
  requestError,
  type AnswerError,
  type Appointment,
  type AppointmentStatus,
  type DayPart,
  type DoctorRequest,
  type Mode,
  type NavPrefs,
  type RequestError,
  type RequestInput,
  type SavedPlace,
} from "./logic";
import type { CarePlace } from "./places";

/** Every query runs as the signed-in person; the database decides what they may see and do. */

const s = (v: unknown) => (v === null || v === undefined ? null : String(v));

/** BiLuna doctors this person can see: only those the owner checked, on the same side, never themselves. A to Z. */
export async function navigatorDoctors(): Promise<DoctorCard[]> {
  const list = await doctorsToShareWith();
  // A doctor's details are visible only once approved; a doctor without visible details is not listed.
  return list.filter((d) => d.specialty !== null);
}

type ApptRow = {
  id: string;
  doctor_id: string;
  doctor_name: string;
  specialty: string | null;
  workplace: string | null;
  reason: string;
  preferred_day: string;
  preferred_part: string;
  mode: string;
  status: string;
  confirmed_for: string | null;
  doctor_note: string | null;
  created_at: string;
  updated_at: string;
};

export async function myAppointments(): Promise<Appointment[]> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("my_appointments");
  if (error || !Array.isArray(data)) return [];
  return (data as ApptRow[]).map((r) => ({
    id: r.id,
    doctorId: r.doctor_id,
    doctorName: String(r.doctor_name),
    specialty: s(r.specialty),
    workplace: s(r.workplace),
    reason: r.reason,
    preferredDay: r.preferred_day,
    preferredPart: r.preferred_part as DayPart,
    mode: r.mode as Mode,
    status: r.status as AppointmentStatus,
    confirmedFor: s(r.confirmed_for),
    doctorNote: s(r.doctor_note),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function requestAppointment(
  v: RequestInput,
): Promise<{ ok: true } | { ok: false; error: RequestError }> {
  const supabase = await db();
  const { error } = await supabase.rpc("request_appointment", {
    p_doctor: v.doctorId,
    p_reason: v.reason,
    p_day: v.day,
    p_part: v.part,
    p_mode: v.mode,
  });
  return error
    ? { ok: false, error: requestError(error.message) }
    : { ok: true };
}

export async function cancelAppointment(id: string): Promise<boolean> {
  const supabase = await db();
  const { error } = await supabase.rpc("cancel_appointment", { p_id: id });
  return !error;
}

type DoctorRow = Omit<
  ApptRow,
  "doctor_id" | "doctor_name" | "specialty" | "workplace"
> & { patient_name: string };

/** Requests to this doctor (the database refuses doctors the owner has not checked). */
export async function doctorRequests(): Promise<DoctorRequest[]> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("doctor_appointments");
  if (error || !Array.isArray(data)) return [];
  return (data as DoctorRow[]).map((r) => ({
    id: r.id,
    patientName: String(r.patient_name),
    reason: r.reason,
    preferredDay: r.preferred_day,
    preferredPart: r.preferred_part as DayPart,
    mode: r.mode as Mode,
    status: r.status as AppointmentStatus,
    confirmedFor: s(r.confirmed_for),
    doctorNote: s(r.doctor_note),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function answerRequest(
  id: string,
  confirm: boolean,
  at: string | null,
  note: string,
): Promise<{ ok: true } | { ok: false; error: AnswerError }> {
  const supabase = await db();
  const { error } = await supabase.rpc("answer_appointment", {
    p_id: id,
    p_confirm: confirm,
    p_at: at,
    p_note: note,
  });
  if (!error) return { ok: true };
  const map: Record<string, AnswerError> = {
    bad_time: "badTime",
    bad_note: "badNote",
    not_found: "notFound",
  };
  return { ok: false, error: map[error.message] ?? "failed" };
}

type PlaceRow = {
  id: string;
  kind: string;
  ref: string;
  name: string;
  address: string | null;
  phone: string | null;
  lat: number | null;
  lon: number | null;
  emergency: boolean;
  saved_at: string;
};

export async function savedPlaces(): Promise<SavedPlace[]> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("saved_places")
    .select(
      "id, kind, ref, name, address, phone, lat, lon, emergency, saved_at",
    )
    .order("saved_at", { ascending: false })
    .limit(100);
  if (error || !data) return [];
  return (data as PlaceRow[]).map((r) => ({
    id: r.id,
    kind: r.kind as SavedPlace["kind"],
    ref: r.ref,
    name: r.name,
    address: r.address,
    phone: r.phone,
    lat: r.lat === null ? null : Number(r.lat),
    lon: r.lon === null ? null : Number(r.lon),
    emergency: !!r.emergency,
    savedAt: r.saved_at,
  }));
}

/** Inside the box the database accepts for a saved place's position (Bangladesh). */
const inBangladesh = (lat: number, lon: number) =>
  lat >= 20 && lat <= 27.5 && lon >= 87.5 && lon <= 93;

export async function savePlace(p: CarePlace): Promise<string | null> {
  const supabase = await db();
  const inside = inBangladesh(p.lat, p.lon);
  const { data, error } = await supabase.rpc("save_place", {
    p_kind: p.kind,
    p_ref: p.id,
    p_name: p.name,
    p_address: p.address,
    p_phone: p.phone,
    p_lat: inside ? p.lat : null,
    p_lon: inside ? p.lon : null,
    p_emergency: p.emergency === "yes",
  });
  return error || typeof data !== "string" ? null : data;
}

export async function saveDoctor(
  d: Pick<DoctorCard, "id" | "name" | "workplace">,
): Promise<string | null> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("save_place", {
    p_kind: "doctor",
    p_ref: d.id,
    p_name: d.name,
    p_address: d.workplace ?? "",
    p_phone: "",
    p_lat: null,
    p_lon: null,
    p_emergency: false,
  });
  return error || typeof data !== "string" ? null : data;
}

export async function forgetPlace(id: string): Promise<boolean> {
  const supabase = await db();
  const { error, count } = await supabase
    .from("saved_places")
    .delete({ count: "exact" })
    .eq("id", id);
  return !error && (count ?? 0) > 0;
}

export async function navPrefs(): Promise<NavPrefs> {
  const supabase = await db();
  const { data } = await supabase
    .from("navigator_prefs")
    .select("area, wheelchair")
    .maybeSingle();
  return {
    area: data?.area ? String(data.area) : null,
    wheelchair: !!data?.wheelchair,
  };
}

export async function saveNavPrefs(p: NavPrefs): Promise<boolean> {
  const supabase = await db();
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return false;
  const { error } = await supabase
    .from("navigator_prefs")
    .upsert(
      {
        owner_id: me,
        area: p.area,
        wheelchair: p.wheelchair,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "owner_id" },
    );
  return !error;
}
