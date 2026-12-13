import type { Metadata } from "next";
import { Card } from "@/components/ui/Card";
import { requirePortal } from "@/lib/auth/require-portal";
import { getDict } from "@/lib/i18n/server";
import {
  TIP_EMOJI,
  TIPS,
  tipForDate,
  type TipCategory,
} from "@/lib/wellness/tips";

export const metadata: Metadata = { title: "Health tips" };

/** All 100 everyday tips, grouped by kind, with today's tip at the top. */
export default async function TipsPage() {
  await requirePortal("patient");
  const { dict, lang } = await getDict();
  const t = dict.tips;
  const today = tipForDate(new Date());
  const cats = Object.keys(TIP_EMOJI) as TipCategory[];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex max-w-3xl flex-col gap-1">
        <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
        <p className="text-body">{t.intro}</p>
        <p className="text-sm text-muted">{t.note}</p>
      </div>

      <Card className="flex items-center gap-4 border-brand/30 p-5">
        <span
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-soft text-4xl"
        >
          {TIP_EMOJI[today.cat]}
        </span>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold tracking-wide text-aqua uppercase">
            {t.today}
          </span>
          <h2 className="font-display text-lg font-semibold">
            {today[lang].title}
          </h2>
          <p className="text-sm leading-relaxed text-body">
            {today[lang].text}
          </p>
        </div>
      </Card>

      {cats.map((cat) => (
        <section
          key={cat}
          aria-labelledby={`tips-${cat}`}
          className="flex flex-col gap-3"
        >
          <h2
            id={`tips-${cat}`}
            className="flex items-center gap-2 text-lg font-semibold text-ink"
          >
            <span aria-hidden="true">{TIP_EMOJI[cat]}</span>
            {t.cats[cat]}
          </h2>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {TIPS.filter((tip) => tip.cat === cat).map((tip) => (
              <li key={tip.id}>
                <Card className="flex h-full flex-col gap-1 p-4">
                  <h3 className="font-semibold text-ink">{tip[lang].title}</h3>
                  <p className="text-sm leading-relaxed text-body">
                    {tip[lang].text}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
