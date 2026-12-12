"use client";

import { useState } from "react";
import type { Level } from "@/lib/academy/logic";
import { ACADEMY_TABS, type AcademyTab } from "@/lib/academy/tabs";
import type { Item, Project } from "@/lib/academy/workspace";
import type { Lang } from "@/lib/i18n/lang";
import { LevelPicker, type DangerT, type T } from "./common";
import { AcademyChat } from "./AcademyChat";
import { Learn } from "./Learn";
import { Research } from "./Research";
import { Workspace } from "./Workspace";

/** BiLuna Academy: four parts on one page. Switching parts keeps what each one shows. */
export function AcademyView({
  t,
  danger,
  lang,
  projects: firstProjects,
  discoveries: firstDiscoveries,
  tab: firstTab,
}: {
  t: T;
  danger: DangerT;
  lang: Lang;
  projects: Project[];
  discoveries: Item[];
  tab: AcademyTab;
}) {
  const [tab, setTab] = useState<AcademyTab>(firstTab);
  const [level, setLevel] = useState<Level>("medium");
  const [projects, setProjects] = useState(firstProjects);
  const [discoveries, setDiscoveries] = useState(firstDiscoveries);

  const choose = (next: AcademyTab) => {
    setTab(next);
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("tab", next);
      window.history.replaceState(null, "", u);
    } catch {}
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <p className="max-w-3xl text-body">{t.intro}</p>
      </div>
      <div
        role="tablist"
        aria-label={t.title}
        className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
      >
        {ACADEMY_TABS.map((id) => (
          <button
            key={id}
            id={`tab-${id}`}
            role="tab"
            type="button"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => choose(id)}
            className={`inline-flex min-h-11 items-center justify-center rounded-full border px-3 text-center text-sm font-semibold sm:px-4 ${
              tab === id
                ? "border-brand bg-brand text-on-brand"
                : "border-line bg-surface text-body hover:border-brand hover:text-brand"
            }`}
          >
            {t.tabs[id]}
          </button>
        ))}
      </div>
      {tab === "research" || tab === "learn" ? (
        <LevelPicker t={t} level={level} onChange={setLevel} />
      ) : null}
      <div
        id="panel-explore"
        role="tabpanel"
        aria-labelledby="tab-explore"
        hidden={tab !== "explore"}
      >
        <AcademyChat
          t={t}
          danger={danger}
          lang={lang}
          onDiscoveries={setDiscoveries}
        />
      </div>
      <div
        id="panel-research"
        role="tabpanel"
        aria-labelledby="tab-research"
        hidden={tab !== "research"}
      >
        <Research
          t={t}
          danger={danger}
          lang={lang}
          level={level}
          projects={projects}
          onProjectItems={(id, n) =>
            setProjects((list) =>
              list.map((p) => (p.id === id ? { ...p, items: n } : p)),
            )
          }
        />
      </div>
      <div
        id="panel-workspace"
        role="tabpanel"
        aria-labelledby="tab-workspace"
        hidden={tab !== "workspace"}
      >
        <Workspace
          t={t}
          lang={lang}
          projects={projects}
          onProjects={setProjects}
          discoveries={discoveries}
          onDiscoveries={setDiscoveries}
        />
      </div>
      <div
        id="panel-learn"
        role="tabpanel"
        aria-labelledby="tab-learn"
        hidden={tab !== "learn"}
      >
        <Learn t={t} danger={danger} lang={lang} level={level} />
      </div>
      <p className="text-xs text-muted">{t.roadmap}</p>
    </div>
  );
}
