import { NextResponse } from "next/server";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { checkAttachment, type Attachment } from "@/lib/health/attachment";
import { dhakaDay } from "@/lib/medicine/logic";
import { toDrafts } from "@/lib/medicine/prescription";
import { readPrescription } from "@/lib/medicine/read-prescription";

export const maxDuration = 120;

/** Preview links only (404 on the live site): the demo's "Add from prescription photo", with the real AI read. */
export async function POST(req: Request) {
  if (!labAllowed()) return new NextResponse("Not found", { status: 404 });
  const body = (await req.json().catch(() => null)) as {
    file?: Attachment;
  } | null;
  const file = body?.file;
  if (!file || typeof file !== "object")
    return NextResponse.json({ ok: false, error: "fileType" });
  const checked = checkAttachment(file);
  if (!checked.ok)
    return NextResponse.json({ ok: false, error: checked.error });
  const read = await readPrescription(file);
  if (!read.ok) return NextResponse.json({ ok: false, error: read.error });
  const drafts = toDrafts(read.rx, dhakaDay());
  const unreadable = read.rx.items.filter(
    (i) => i.clarity === "unreadable",
  ).length;
  if (!drafts.length && !unreadable)
    return NextResponse.json({ ok: false, error: "empty" });
  return NextResponse.json({
    ok: true,
    drafts,
    unreadable,
    items: read.rx.items,
  });
}
