/**
 * Find care near me: hospitals, clinics and diagnostic centres from OpenStreetMap, the free map that volunteers keep
 * up to date. Places are listed by distance only, never ranked. Map details can be old or missing, so every list
 * says where it came from and when BiLuna looked, and the page says to call before going.
 */
import { distanceM } from "@/lib/medicine/pharmacies";

export const CARE_KINDS = ["hospital", "clinic", "diagnostic"] as const;
export type CareKind = (typeof CARE_KINDS)[number];
/** What a search asks for: one kind of place, or hospitals for an emergency. */
export type CareSearch = CareKind | "emergency";

export const isCareSearch = (v: unknown): v is CareSearch =>
  v === "emergency" || (CARE_KINDS as readonly unknown[]).includes(v);

export type CarePlace = {
  id: string;
  kind: CareKind;
  name: string;
  lat: number;
  lon: number;
  distance: number;
  phone: string;
  address: string;
  hours: string;
  allDay: boolean;
  /** What the map says about an emergency department: listed, listed as none, or not said. */
  emergency: "yes" | "no" | null;
  wheelchair: "yes" | "limited" | "no" | null;
  /** The day the map entry was last changed or checked, when the map says (YYYY-MM-DD). */
  mapDate: string | null;
};

const DIAGNOSTIC_NAME =
  /diagnos|imaging|laborator|patholog|radiolog|ডায়াগনস্টিক|ডায়াগনোস্টিক|ল্যাব|প্যাথলজি/i;

/** Which kind of place a map entry is, or null when it is not a place for care. */
export function classify(tags: Record<string, string>): CareKind | null {
  const amenity = tags.amenity ?? "";
  const healthcare = tags.healthcare ?? "";
  const name = `${tags.name ?? ""} ${tags["name:en"] ?? ""} ${tags["name:bn"] ?? ""}`;
  if (["laboratory", "diagnostic", "radiology"].includes(healthcare))
    return "diagnostic";
  if (amenity === "hospital" || healthcare === "hospital") return "hospital";
  if (
    ["clinic", "doctors"].includes(amenity) ||
    ["clinic", "doctor", "centre"].includes(healthcare)
  ) {
    return DIAGNOSTIC_NAME.test(name) ? "diagnostic" : "clinic";
  }
  return null;
}

/** The map query for one kind of search within `radius` metres; `meta` adds each entry's last-change date. */
export function careQuery(
  search: CareSearch,
  lat: number,
  lon: number,
  radius: number,
): string {
  const r = Math.round(Math.min(Math.max(radius, 500), 15000));
  const at = `(around:${r},${lat.toFixed(5)},${lon.toFixed(5)})`;
  const parts =
    search === "hospital" || search === "emergency"
      ? [
          `nwr["amenity"="hospital"]${at};`,
          `nwr["healthcare"="hospital"]${at};`,
        ]
      : search === "clinic"
        ? [
            `nwr["amenity"~"^(clinic|doctors)$"]${at};`,
            `nwr["healthcare"~"^(clinic|doctor|centre)$"]${at};`,
          ]
        : [
            `nwr["healthcare"~"^(laboratory|diagnostic|radiology)$"]${at};`,
            `nwr["amenity"~"^(clinic|hospital|doctors)$"]["name"~"diagnos|imaging|laborator|patholog|ডায়াগনস্টিক",i]${at};`,
          ];
  return `[out:json][timeout:20];(${parts.join("")});out center tags meta 80;`;
}

type El = {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
  timestamp?: string;
};

const t = (v: unknown, max = 120) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
const day = (v: unknown): string | null =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null;

function yesNo(v: string | undefined): "yes" | "no" | null {
  if (v === "yes") return "yes";
  if (v === "no") return "no";
  return null;
}

function wheelchairOf(v: string | undefined): CarePlace["wheelchair"] {
  return v === "yes" || v === "limited" || v === "no" ? v : null;
}

/** Reads the map answer for a search, nearest first, at most 30. Entries without a position or name are dropped. */
export function parseCare(
  json: unknown,
  lat: number,
  lon: number,
  lang: "en" | "bn",
  search: CareSearch,
): CarePlace[] {
  const els =
    json &&
    typeof json === "object" &&
    Array.isArray((json as { elements?: unknown }).elements)
      ? (json as { elements: El[] }).elements
      : [];
  const want: CareKind = search === "emergency" ? "hospital" : search;
  const out: CarePlace[] = [];
  const seen = new Set<string>();
  for (const e of els) {
    const pLat = typeof e.lat === "number" ? e.lat : e.center?.lat;
    const pLon = typeof e.lon === "number" ? e.lon : e.center?.lon;
    if (
      typeof pLat !== "number" ||
      typeof pLon !== "number" ||
      !Number.isFinite(pLat) ||
      !Number.isFinite(pLon)
    )
      continue;
    const tags = e.tags ?? {};
    const kind = classify(tags);
    if (kind !== want) continue;
    const name =
      (lang === "bn" ? t(tags["name:bn"]) : t(tags["name:en"])) ||
      t(tags.name) ||
      t(tags["name:en"]) ||
      t(tags["name:bn"]);
    if (!name) continue;
    const id = `${e.type ?? "node"}/${e.id ?? out.length}`;
    if (!/^(node|way|relation)\/\d{1,15}$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    const emergency = yesNo(tags.emergency);
    // An emergency search leaves out hospitals the map lists as having no emergency department.
    if (search === "emergency" && emergency === "no") continue;
    const hours = t(tags.opening_hours, 80);
    out.push({
      id,
      kind,
      name,
      lat: pLat,
      lon: pLon,
      distance: distanceM(lat, lon, pLat, pLon),
      phone: t(tags.phone || tags["contact:phone"], 40),
      address: [
        t(tags["addr:housenumber"], 20),
        t(tags["addr:street"], 60),
        t(tags["addr:city"], 40),
      ]
        .filter(Boolean)
        .join(", "),
      hours,
      allDay: hours === "24/7",
      emergency,
      wheelchair: wheelchairOf(tags.wheelchair),
      mapDate:
        day(tags.check_date) ?? day(tags["survey:date"]) ?? day(e.timestamp),
    });
  }
  return mergeTwins(
    out.sort((a, b) => a.distance - b.distance || a.name.localeCompare(b.name)),
  ).slice(0, 30);
}

const sameName = (a: string, b: string) =>
  a.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") ===
  b.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/**
 * The map often has one place twice (a point and its building). Entries with the same name within 300 m are shown
 * once, keeping the nearer one and filling in what only the other one says.
 */
export function mergeTwins(list: readonly CarePlace[]): CarePlace[] {
  const out: CarePlace[] = [];
  for (const p of list) {
    const twin = out.find(
      (q) =>
        sameName(q.name, p.name) && distanceM(q.lat, q.lon, p.lat, p.lon) < 300,
    );
    if (!twin) {
      out.push({ ...p });
      continue;
    }
    twin.phone ||= p.phone;
    twin.address ||= p.address;
    twin.hours ||= p.hours;
    twin.allDay ||= p.allDay;
    twin.emergency =
      twin.emergency === "yes" || p.emergency === "yes"
        ? "yes"
        : (twin.emergency ?? p.emergency);
    twin.wheelchair ??= p.wheelchair;
    if (p.mapDate && (!twin.mapDate || p.mapDate > twin.mapDate))
      twin.mapDate = p.mapDate;
  }
  return out;
}

/** Only places the map lists as wheelchair accessible (fully or partly), when the person asks for that. */
export function filterPlaces(
  list: readonly CarePlace[],
  opts: { wheelchair: boolean },
): CarePlace[] {
  return opts.wheelchair
    ? list.filter((p) => p.wheelchair === "yes" || p.wheelchair === "limited")
    : [...list];
}

/** A phone number as a tel: link (digits and + only), or null when there is nothing to call. */
export function telHref(phone: string): string | null {
  const first = phone.split(/[;,/]/)[0] ?? "";
  const digits = first.replace(/[^\d+]/g, "");
  return digits.replace(/\D/g, "").length >= 3 ? `tel:${digits}` : null;
}

/** A typed area ("Mirpur, Dhaka") cleaned for a place search: 2–80 characters, no control characters. */
export function cleanArea(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v
    .replace(/[\u0000-\u001f\u007f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return s.length >= 2 && s.length <= 80 ? s : null;
}
