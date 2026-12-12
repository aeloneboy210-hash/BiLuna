import { NextResponse } from "next/server";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { searchPackPrices } from "@/lib/medicine/store";

/** Preview links only (404 on the live site): the test page's printed-price lookup, from the real reference list. */
export async function POST(req: Request) {
  if (!labAllowed()) return new NextResponse("Not found", { status: 404 });
  const body = (await req.json().catch(() => null)) as { q?: unknown } | null;
  const q = typeof body?.q === "string" ? body.q.slice(0, 80) : "";
  return NextResponse.json(await searchPackPrices(q));
}
