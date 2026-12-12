import { NextResponse } from "next/server";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { searchPapers, wikiPages } from "@/lib/academy/fetch";

/** Preview links only (404 on the live site): checks that BiLuna's server can reach OpenAlex and Wikipedia. Reads only. */
export async function POST() {
  if (!labAllowed()) return new NextResponse("Not found", { status: 404 });
  const t0 = Date.now();
  const [papers, en, bn] = await Promise.all([
    searchPapers("dengue Bangladesh"),
    wikiPages("photosynthesis", "en"),
    wikiPages("সালোকসংশ্লেষণ", "bn"),
  ]);
  return NextResponse.json({
    ms: Date.now() - t0,
    papers: papers
      ? papers
          .slice(0, 3)
          .map((p) => ({
            title: p.title,
            year: p.year,
            doi: p.doi,
            abstract: Boolean(p.abstract),
            authors: p.authors.length,
          }))
      : null,
    en: en?.map((p) => p.title) ?? null,
    bn: bn?.map((p) => `${p.lang}: ${p.title}`) ?? null,
  });
}
