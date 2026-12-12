import "server-only";
import { cleanPosition, type Trace } from "@/lib/medicine/pharmacies-server";
import {
  careQuery,
  parseCare,
  type CarePlace,
  type CareSearch,
} from "./places";

/**
 * Asks OpenStreetMap's free services for places of care near a point, from BiLuna's server (so the map service never
 * sees the person's internet address). The place search (Nominatim) goes first; the shared map query services are
 * tried if it does not answer. The position is used once and not stored or logged.
 */
const SERVICES = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const UA = "BiLuna/1.0 (+https://biluna.vercel.app)";

type NominatimRow = {
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  category?: string;
  type?: string;
  display_name?: string;
  extratags?: Record<string, string> | null;
  address?: Record<string, string>;
};

async function overpass(
  url: string,
  query: string,
  trace?: Trace,
): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "user-agent": UA,
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
    if (!res.ok) {
      trace?.push(`${new URL(url).host} ${res.status}`);
      return null;
    }
    const json = (await res.json().catch(() => null)) as {
      elements?: unknown;
    } | null;
    if (!json || !Array.isArray(json.elements)) {
      trace?.push(`${new URL(url).host} not-json`);
      return null;
    }
    trace?.push(`${new URL(url).host} ok ${json.elements.length}`);
    return json;
  } catch (e) {
    trace?.push(
      `${new URL(url).host} error ${e instanceof Error ? e.name : "unknown"}`,
    );
    return null;
  }
}

/** The place search, asked for one kind of place in a box around the point, shaped like the map query's answer. */
async function nominatim(
  search: CareSearch,
  lat: number,
  lon: number,
  radius: number,
  trace?: Trace,
): Promise<unknown | null> {
  const d = radius / 111000;
  const params = new URLSearchParams({
    format: "jsonv2",
    viewbox: `${(lon - d).toFixed(3)},${(lat + d).toFixed(3)},${(lon + d).toFixed(3)},${(lat - d).toFixed(3)}`,
    bounded: "1",
    limit: "40",
    extratags: "1",
    addressdetails: "1",
  });
  if (search === "diagnostic") params.set("q", "diagnostic");
  else params.set("amenity", search === "clinic" ? "clinic" : "hospital");
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?${params}`,
      {
        headers: { "user-agent": UA, "accept-language": "en,bn" },
        signal: AbortSignal.timeout(10000),
        cache: "no-store",
      },
    );
    if (!res.ok) {
      trace?.push(`nominatim ${res.status}`);
      return null;
    }
    const rows = (await res.json().catch(() => null)) as NominatimRow[] | null;
    if (!Array.isArray(rows)) return null;
    trace?.push(`nominatim ok ${rows.length}`);
    return {
      elements: rows.map((r) => {
        const x = r.extratags ?? {};
        return {
          type: r.osm_type,
          id: r.osm_id,
          lat: Number(r.lat),
          lon: Number(r.lon),
          tags: {
            ...x,
            name: r.name ?? "",
            amenity:
              r.category === "amenity" ? (r.type ?? "") : (x.amenity ?? ""),
            healthcare:
              r.category === "healthcare"
                ? (r.type ?? "")
                : (x.healthcare ?? ""),
            "addr:street": r.address?.road ?? "",
            "addr:city":
              r.address?.city ??
              r.address?.town ??
              r.address?.suburb ??
              r.address?.village ??
              "",
          },
        };
      }),
    };
  } catch (e) {
    trace?.push(`nominatim error ${e instanceof Error ? e.name : "unknown"}`);
    return null;
  }
}

/** Places of care near a point, nearest first. Widens the search when few are found; null when the map did not answer. */
export async function findCare(
  lat: number,
  lon: number,
  search: CareSearch,
  lang: "en" | "bn",
  trace?: Trace,
): Promise<CarePlace[] | null> {
  let answered = false;
  let last: CarePlace[] = [];
  for (const radius of [3000, 10000, 25000]) {
    let answer: unknown | null = await nominatim(
      search,
      lat,
      lon,
      radius,
      trace,
    );
    for (const url of SERVICES) {
      if (answer) break;
      answer = await overpass(url, careQuery(search, lat, lon, radius), trace);
    }
    if (!answer) continue;
    answered = true;
    last = parseCare(answer, lat, lon, lang, search);
    if (last.length >= 3) return last;
  }
  return answered ? last : null;
}

/** A typed area in Bangladesh ("Mirpur, Dhaka") as a point, or null when the place search cannot find it. */
/** Place types that mean a town, city or part of one (preferred over a whole division or district). */
const LOCAL = new Set([
  "city",
  "town",
  "village",
  "suburb",
  "quarter",
  "neighbourhood",
  "city_district",
  "borough",
  "hamlet",
  "municipality",
]);

export async function findArea(
  area: string,
  trace?: Trace,
): Promise<{ lat: number; lon: number; label: string } | null> {
  const params = new URLSearchParams({
    format: "jsonv2",
    q: area,
    countrycodes: "bd",
    limit: "8",
  });
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?${params}`,
      {
        headers: { "user-agent": UA, "accept-language": "en,bn" },
        signal: AbortSignal.timeout(10000),
        cache: "no-store",
      },
    );
    if (!res.ok) {
      trace?.push(`nominatim area ${res.status}`);
      return null;
    }
    const rows =
      ((await res.json().catch(() => null)) as
        (NominatimRow & { addresstype?: string })[] | null) ?? [];
    // A town or city of that name first (so "Sylhet" means the city, not the whole division), then the best match.
    const r =
      (Array.isArray(rows) ? rows : []).find((x) =>
        LOCAL.has(String(x.addresstype ?? x.type ?? "")),
      ) ?? (Array.isArray(rows) ? rows[0] : undefined);
    const pos = r ? cleanPosition(Number(r.lat), Number(r.lon)) : null;
    trace?.push(
      `nominatim area ${pos ? `ok ${r?.addresstype ?? r?.type ?? ""}` : "none"}`,
    );
    if (!r || !pos) return null;
    return {
      ...pos,
      label: String(r.display_name ?? area)
        .split(",")
        .slice(0, 3)
        .join(",")
        .trim(),
    };
  } catch (e) {
    trace?.push(
      `nominatim area error ${e instanceof Error ? e.name : "unknown"}`,
    );
    return null;
  }
}
