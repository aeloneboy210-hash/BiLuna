import { NextResponse } from "next/server";
import { labAllowed } from "@/lib/ai/lab-allowed";
import {
  runChat,
  runCheck,
  runExplain,
  runIdeas,
  runLesson,
  runSearch,
} from "@/lib/academy/core";

/**
 * Preview links only (404 on the live site): the no-sign-in Academy test page uses the real search and the real AI
 * through here, so its answers can be checked before going live. Saves nothing; the test workspace lives in the browser.
 */
const allow = async () => "ok" as const;
const s = (v: unknown) => (typeof v === "string" ? v : "");

export async function POST(req: Request) {
  if (!labAllowed()) return new NextResponse("Not found", { status: 404 });
  const body = (await req.json().catch(() => null)) as {
    op?: string;
    a?: unknown[];
  } | null;
  const a = Array.isArray(body?.a) ? body.a : [];
  switch (body?.op) {
    case "chat":
      return NextResponse.json(
        await runChat(s(a[0]), s(a[1]), a[2], s(a[3]), allow),
      );
    case "lesson":
      return NextResponse.json(
        await runLesson(s(a[0]), s(a[1]), s(a[2]), allow),
      );
    case "check":
      return NextResponse.json(
        await runCheck(s(a[0]), s(a[1]), s(a[2]), s(a[3]), s(a[4]), allow),
      );
    case "search":
      return NextResponse.json(
        await runSearch(s(a[0]), s(a[1]), s(a[2]) || null),
      );
    case "explain":
      return NextResponse.json(
        await runExplain(s(a[0]), s(a[1]), s(a[2]), allow),
      );
    case "ideas":
      return NextResponse.json(
        await runIdeas(s(a[0]), s(a[1]), s(a[2]) || null, s(a[3]), allow),
      );
    default:
      return new NextResponse("Bad request", { status: 400 });
  }
}
