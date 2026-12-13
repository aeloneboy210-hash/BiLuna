import type React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { IconTile } from "@/components/ui/IconTile";
import { FEATURES, featureHref, type Feature } from "@/lib/features";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { MODULES } from "@/lib/modules";

/**
 * Every feature by name: ready ones grouped by module, then everything still coming. Ready cards open the
 * feature; coming-soon cards lead to the roadmap. `hrefFor` lets the preview test page point cards elsewhere.
 */
export function FeatureGrid({
  dict,
  hrefFor = featureHref,
}: {
  dict: Dictionary;
  hrefFor?: (f: Feature) => string;
}) {
  const t = dict.features;
  // Ready features grouped by module, then everything still coming in one group.
  const groups = MODULES.map((m) => ({
    id: m.id as string,
    title: dict.moduleNames[m.id].full,
    items: FEATURES.filter((f) => f.module === m.id && f.ready),
  }))
    .filter((g) => g.items.length > 0)
    .concat({
      id: "soon",
      title: t.soon,
      items: FEATURES.filter((f) => !f.ready),
    });
  const moduleName = (f: Feature) => dict.moduleNames[f.module].full;

  const card = (f: Feature, i: number) => {
    const words = t.cards[f.id];
    // Cards rise in one after another, and each breathes a little out of step with its neighbours.
    const style = {
      animationDelay: `${i * 70}ms`,
      "--breathe-delay": `${(i % 4) * 0.6}s`,
    } as React.CSSProperties;
    return (
      <li key={f.id} className="motion-safe:animate-rise" style={style}>
        <Link
          href={hrefFor(f)}
          className="block h-full rounded-2xl"
          aria-label={`${words.title}${f.ready ? "" : ` (${t.underDev})`}`}
        >
          <Card
            className={`flex h-full flex-col gap-3 p-4 sm:p-5 ${f.ready ? "feature-card" : "opacity-60"}`}
          >
            <div className="flex items-start justify-between gap-2">
              {f.ready ? (
                <span className="feature-icon">
                  <IconTile name={f.icon} />
                </span>
              ) : (
                <IconTile name={f.icon} />
              )}
              <span
                className={`rounded-full px-2.5 py-0.5 text-[0.7rem] font-bold tracking-wide uppercase ${f.ready ? "bg-soft text-brand" : "bg-[#fff4dc] text-warn"}`}
              >
                {f.ready ? words.tag : t.underDev}
              </span>
            </div>
            <span className="font-display text-lg leading-snug font-semibold text-ink">
              {words.title}
            </span>
            <span className="text-sm leading-snug text-body">{words.text}</span>
            {f.ready ? null : (
              <span className="mt-auto text-xs font-semibold text-muted">
                {moduleName(f)}
              </span>
            )}
            {f.ready ? (
              <span className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-semibold text-brand">
                {t.open}
                <Icon name="arrowRight" className="feature-arrow h-4 w-4" />
              </span>
            ) : null}
          </Card>
        </Link>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {groups.map(({ id, title, items }) => (
        <section
          key={id}
          aria-labelledby={`group-${id}`}
          className="flex flex-col gap-3"
        >
          <h2 id={`group-${id}`} className="text-lg font-semibold">
            {title}
          </h2>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((f, i) => card(f, i))}
          </ul>
        </section>
      ))}
    </div>
  );
}
