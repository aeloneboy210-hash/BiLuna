import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { parseTab } from "@/lib/academy/tabs";
import type { Item, Project } from "@/lib/academy/workspace";
import { getDict } from "@/lib/i18n/server";
import { LabAcademyDemo } from "./LabAcademyDemo";

export const metadata: Metadata = {
  title: "Test Academy page",
  robots: { index: false },
};

const P1 = "00000000-0000-4000-8000-0000000000a1";
const at = "2026-12-12T03:00:00.000Z";
const projects: Project[] = [
  {
    id: P1,
    title: "Sample project: dengue in Dhaka",
    question: "Why do dengue cases rise after the monsoon?",
    items: 2,
    updatedAt: at,
  },
];
const items: Item[] = [
  {
    id: "00000000-0000-4000-8000-0000000000b1",
    projectId: P1,
    kind: "note",
    section: "Background",
    title: "My first note",
    body: "Sample note written by the person.",
    byAi: false,
    url: null,
    sourceId: null,
    paper: null,
    createdAt: at,
    updatedAt: at,
  },
  {
    id: "00000000-0000-4000-8000-0000000000b2",
    projectId: P1,
    kind: "note",
    section: "Ideas",
    title: "Does rainfall timing predict case peaks?",
    body: "Sample AI suggestion kept by the person.",
    byAi: true,
    url: null,
    sourceId: null,
    paper: null,
    createdAt: at,
    updatedAt: at,
  },
];

/** Preview links only (404 on the live site): Academy with a sample project, no sign-in. Search and AI are real; nothing is saved. */
export default async function LabAcademyPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  if (!labAllowed()) notFound();
  const { dict, lang } = await getDict();
  const sp = await searchParams;
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
      <LabAcademyDemo
        t={dict.academy}
        danger={dict.health.danger}
        lang={lang}
        projects={projects}
        items={items}
        tab={parseTab(sp.tab)}
      />
    </main>
  );
}
