import type { Metadata } from "next";
import { Card } from "@/components/ui/Card";
import { IconTile } from "@/components/ui/IconTile";
import { getDict } from "@/lib/i18n/server";
import { CAPABILITY_GROUPS } from "@/lib/intelligence/capabilities";
import { MODULES } from "@/lib/modules";
import { MODULE_ICONS } from "@/lib/ui/module-icons";

export const metadata: Metadata = { title: "Roadmap" };

/** Only what is not built yet: working parts are not listed here, each item is marked "Under development". */
export default async function RoadmapPage() {
  const { dict, lang } = await getDict();
  const t = dict.roadmap;
  const badge = (
    <span className="rounded-full bg-[#fff4dc] px-3 py-1 text-xs font-semibold text-warn">
      {dict.features.underDev}
    </span>
  );
  const modules = MODULES.filter((m) => m.status !== "working");
  const parts = CAPABILITY_GROUPS.flatMap((g) => g.items).filter(
    (c) => c.status !== "working",
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex max-w-3xl flex-col gap-2">
        <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
        <p className="leading-relaxed text-body">{t.intro}</p>
      </div>

      <section aria-labelledby="soon-title" className="flex flex-col gap-5">
        <h2
          id="soon-title"
          className="text-sm font-semibold tracking-[0.18em] text-aqua uppercase"
        >
          {t.later}
        </h2>

        {modules.length > 0 ? (
          <div className="flex flex-col gap-3">
            <h3 className="text-base font-semibold text-ink">{t.modules}</h3>
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {modules.map((m) => (
                <li key={m.id} id={m.id} className="scroll-mt-6">
                  <Card className="flex h-full flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <IconTile name={MODULE_ICONS[m.id]} />
                        <h4 className="text-lg font-semibold">
                          {dict.moduleNames[m.id].full}
                        </h4>
                      </div>
                      {badge}
                    </div>
                    <p className="text-sm leading-relaxed text-body">
                      {dict.moduleBlurbs[m.id]}
                    </p>
                  </Card>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {parts.length > 0 ? (
          <div className="flex flex-col gap-3">
            <h3 className="text-base font-semibold text-ink">
              {t.intelligence}
            </h3>
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {parts.map((c) => (
                <li key={c.id} id={c.id} className="scroll-mt-6">
                  <Card className="flex h-full flex-col gap-2 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h4 className="text-lg font-semibold">{c.name[lang]}</h4>
                      {badge}
                    </div>
                    <p className="text-sm leading-relaxed text-body">
                      {c.where[lang]}
                    </p>
                  </Card>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}
