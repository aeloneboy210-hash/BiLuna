"use client";

import { useState } from "react";
import { AcademyView } from "@/components/academy/AcademyView";
import { AcademyHandlersContext } from "@/components/academy/handlers";
import { makeLabAcademy } from "@/components/academy/lab-academy";
import type { AcademyTab } from "@/lib/academy/tabs";
import type { Item, Project } from "@/lib/academy/workspace";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";

export function LabAcademyDemo({
  t,
  danger,
  lang,
  projects,
  items,
  tab,
}: {
  t: Dictionary["academy"];
  danger: Dictionary["health"]["danger"];
  lang: Lang;
  projects: Project[];
  items: Item[];
  tab: AcademyTab;
}) {
  const [handlers] = useState(() => makeLabAcademy(projects, items));
  return (
    <AcademyHandlersContext.Provider value={handlers}>
      <AcademyView
        t={t}
        danger={danger}
        lang={lang}
        projects={projects}
        discoveries={items.filter((i) => i.projectId === null)}
        tab={tab}
      />
    </AcademyHandlersContext.Provider>
  );
}
