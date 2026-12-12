import { NextResponse } from "next/server";
import { labAllowed } from "@/lib/ai/lab-allowed";
import {
  cleanPosition,
  findPharmacies,
} from "@/lib/medicine/pharmacies-server";

/** Preview links only (404 on the live site): the demo's pharmacy finder. */
export async function POST(req: Request) {
  if (!labAllowed()) return new NextResponse("Not found", { status: 404 });
  const body = (await req.json().catch(() => null)) as {
    lat?: unknown;
    lon?: unknown;
    lang?: unknown;
  } | null;
  const at = cleanPosition(body?.lat, body?.lon);
  if (!at) return NextResponse.json({ result: "outside" });
  const trace: string[] = [];
  const result = await findPharmacies(
    at.lat,
    at.lon,
    body?.lang === "bn" ? "bn" : "en",
    trace,
  );
  return NextResponse.json({ result, trace });
}
