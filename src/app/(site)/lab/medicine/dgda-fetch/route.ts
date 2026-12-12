import { NextResponse } from "next/server";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { fetchAlerts, registerInfo, registerPage } from "@/lib/dgda/fetch";

/**
 * Preview links only (404 on the live site): checks that BiLuna's server can fetch DGDA's public pages, as the owner's
 * Update buttons do. Reads only; saves nothing.
 */
export async function POST() {
  if (!labAllowed()) return new NextResponse("Not found", { status: 404 });
  const t0 = Date.now();
  const [info, page, alerts] = await Promise.all([
    registerInfo(),
    registerPage(3),
    fetchAlerts(),
  ]);
  return NextResponse.json({
    ms: Date.now() - t0,
    register: info,
    page3: page ? { rows: page.length, first: page[0] ?? null } : null,
    alerts: alerts
      ? { count: alerts.length, products: alerts.map((a) => a.product) }
      : null,
  });
}
