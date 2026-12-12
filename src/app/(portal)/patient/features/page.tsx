import type { Metadata } from "next";
import Link from "next/link";
import { FeatureGrid } from "@/components/FeatureGrid";
import { Card } from "@/components/ui/Card";
import { IconTile } from "@/components/ui/IconTile";
import { MODULES, moduleHref, moduleStatusKey } from "@/lib/modules";
import { MODULE_ICONS } from "@/lib/ui/module-icons";
import { Icon } from "@/components/ui/Icon";
import { requirePortal } from "@/lib/auth/require-portal";
import { getDict } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Features" };

/** Every feature by name. Each can be used through the chat, or opened here on its own. */
export default async function FeaturesPage() {
  await requirePortal("patient");
  const { dict } = await getDict();
  const t = dict.features;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
          <p className="text-body">{t.intro}</p>
        </div>
        <Link
          href="/patient"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-on-brand hover:opacity-90"
        >
          <Icon name="chat" className="h-4 w-4" />
          {t.back}
        </Link>
      </div>
      {/* The eight BiLuna modules, shown like features: open now, or what is coming. */}
      <section aria-labelledby="modules-title" className="flex flex-col gap-3">
        <h2
          id="modules-title"
          className="text-sm font-semibold tracking-[0.18em] text-aqua uppercase"
        >
          {dict.welcome.modulesTitle}
        </h2>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {MODULES.map((m, i) => {
            const working = m.status === "working";
            return (
              <li
                key={m.id}
                className="motion-safe:animate-rise"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <Link href={moduleHref(m)} className="block h-full rounded-2xl">
                  <Card
                    className={`flex h-full flex-col gap-3 p-4 sm:p-5 ${working ? "feature-card" : "opacity-60"}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      {working ? (
                        <span className="feature-icon">
                          <IconTile name={MODULE_ICONS[m.id]} />
                        </span>
                      ) : (
                        <IconTile name={MODULE_ICONS[m.id]} />
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[0.7rem] font-bold tracking-wide uppercase ${working ? "bg-soft text-brand" : "bg-[#fff4dc] text-warn"}`}
                      >
                        {dict.moduleStatus[moduleStatusKey(m)]}
                      </span>
                    </div>
                    <span className="font-display text-lg leading-snug font-semibold text-ink">
                      {dict.moduleNames[m.id].full}
                    </span>
                    <span className="text-sm leading-snug text-body">
                      {dict.moduleBlurbs[m.id]}
                    </span>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <FeatureGrid dict={dict} />
    </div>
  );
}
