import { NextResponse } from "next/server";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { cleanPosition } from "@/lib/medicine/pharmacies-server";
import { cleanArea, isCareSearch } from "@/lib/navigator/places";
import { findArea, findCare } from "@/lib/navigator/places-server";

/** Preview links only (404 on the live site): Navigator's map search, with what each map service said. */
export async function POST(req: Request) {
  if (!labAllowed()) return new NextResponse("Not found", { status: 404 });
  const body = (await req.json().catch(() => null)) as {
    lat?: unknown;
    lon?: unknown;
    area?: unknown;
    search?: unknown;
    lang?: unknown;
  } | null;
  const search = isCareSearch(body?.search) ? body.search : "hospital";
  const lang = body?.lang === "bn" ? "bn" : "en";
  const trace: string[] = [];
  let at = cleanPosition(body?.lat, body?.lon);
  let label: string | null = null;
  if (!at && body?.area !== undefined) {
    const area = cleanArea(body.area);
    const found = area ? await findArea(area, trace) : null;
    if (!found) return NextResponse.json({ result: "noArea", trace });
    at = { lat: found.lat, lon: found.lon };
    label = found.label;
  }
  if (!at) return NextResponse.json({ result: "outside", trace });
  const places = await findCare(at.lat, at.lon, search, lang, trace);
  return NextResponse.json({
    result: places
      ? { places, at: new Date().toISOString(), area: label }
      : null,
    trace,
  });
}
