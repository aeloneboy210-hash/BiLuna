"use server";

import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/auth/require-portal";
import { cleanPosition } from "@/lib/medicine/pharmacies-server";
import {
  checkRequest,
  dhakaToday,
  type Appointment,
  type RequestError,
  type RequestInput,
} from "@/lib/navigator/logic";
import {
  cleanArea,
  isCareSearch,
  type CarePlace,
  type CareSearch,
} from "@/lib/navigator/places";
import { findArea, findCare } from "@/lib/navigator/places-server";
import {
  cancelAppointment,
  forgetPlace,
  myAppointments,
  navigatorDoctors,
  requestAppointment,
  saveDoctor,
  saveNavPrefs,
  savePlace,
} from "@/lib/navigator/store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lang2 = (l: unknown): "en" | "bn" => (l === "bn" ? "bn" : "en");

export type CareResult =
  | { places: CarePlace[]; at: string; area: string | null }
  | "outside"
  | "noArea"
  | null;

/** Places of care near a position inside Bangladesh, nearest first; null if the map services did not answer. */
export async function findCareAction(
  lat: number,
  lon: number,
  search: CareSearch,
  lang: "en" | "bn",
): Promise<CareResult> {
  await requirePortal("patient");
  const at = cleanPosition(lat, lon);
  if (!at) return "outside";
  if (!isCareSearch(search)) return null;
  const places = await findCare(at.lat, at.lon, search, lang2(lang));
  return places ? { places, at: new Date().toISOString(), area: null } : null;
}

/** The same, near an area the person typed (for when the phone's location is off or not allowed). */
export async function findCareByAreaAction(
  area: string,
  search: CareSearch,
  lang: "en" | "bn",
): Promise<CareResult> {
  await requirePortal("patient");
  const clean = cleanArea(area);
  if (!clean || !isCareSearch(search)) return "noArea";
  const point = await findArea(clean);
  if (!point) return "noArea";
  const places = await findCare(point.lat, point.lon, search, lang2(lang));
  return places
    ? { places, at: new Date().toISOString(), area: point.label }
    : null;
}

function validPlace(p: unknown): p is CarePlace {
  const x = p as CarePlace;
  return (
    !!x &&
    typeof x === "object" &&
    ["hospital", "clinic", "diagnostic"].includes(x.kind) &&
    typeof x.id === "string" &&
    /^(node|way|relation)\/\d{1,15}$/.test(x.id) &&
    typeof x.name === "string" &&
    typeof x.lat === "number" &&
    typeof x.lon === "number" &&
    typeof x.address === "string" &&
    typeof x.phone === "string"
  );
}

/** Saves a place found on the map; returns the saved row's id, or null. */
export async function savePlaceAction(
  place: CarePlace,
): Promise<string | null> {
  await requirePortal("patient");
  if (!validPlace(place)) return null;
  const id = await savePlace(place);
  if (id) revalidatePath("/patient/navigator");
  return id;
}

export async function saveDoctorAction(
  doctorId: string,
): Promise<string | null> {
  await requirePortal("patient");
  if (!UUID.test(doctorId)) return null;
  const doctor = (await navigatorDoctors()).find((d) => d.id === doctorId);
  if (!doctor) return null;
  const id = await saveDoctor(doctor);
  if (id) revalidatePath("/patient/navigator");
  return id;
}

export async function forgetPlaceAction(id: string): Promise<boolean> {
  await requirePortal("patient");
  if (!UUID.test(id)) return false;
  const ok = await forgetPlace(id);
  if (ok) revalidatePath("/patient/navigator");
  return ok;
}

export async function requestAppointmentAction(
  input: RequestInput,
): Promise<
  { ok: true; list: Appointment[] } | { ok: false; error: RequestError }
> {
  await requirePortal("patient");
  const checked = checkRequest(
    {
      doctorId: String(input?.doctorId ?? ""),
      reason: String(input?.reason ?? ""),
      day: String(input?.day ?? ""),
      part: String(input?.part ?? ""),
      mode: String(input?.mode ?? ""),
    },
    dhakaToday(),
  );
  if (!checked.ok) return checked;
  const res = await requestAppointment(checked.value);
  if (!res.ok) return res;
  revalidatePath("/patient/navigator");
  return { ok: true, list: await myAppointments() };
}

export async function cancelAppointmentAction(
  id: string,
): Promise<Appointment[] | null> {
  await requirePortal("patient");
  if (!UUID.test(id)) return null;
  if (!(await cancelAppointment(id))) return null;
  revalidatePath("/patient/navigator");
  return myAppointments();
}

export async function saveNavPrefsAction(
  area: string,
  wheelchair: boolean,
): Promise<boolean> {
  await requirePortal("patient");
  const trimmed = String(area ?? "").trim();
  const clean = trimmed ? cleanArea(trimmed) : null;
  if (trimmed && !clean) return false;
  const ok = await saveNavPrefs({
    area: clean,
    wheelchair: wheelchair === true,
  });
  if (ok) revalidatePath("/patient/navigator");
  return ok;
}
