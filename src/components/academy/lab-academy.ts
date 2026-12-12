import type { AcademyHandlers, NoteInput } from "./handlers";
import type {
  ChatResult,
  CheckResult,
  IdeasResult,
  LessonResult,
  PaperResult,
  SearchResult,
} from "@/lib/academy/core";
import type { Paper } from "@/lib/academy/sources";
import type { Item, Project } from "@/lib/academy/workspace";

/**
 * The no-sign-in test page's Academy: real search and AI through the preview-only route, and a workspace kept in the
 * browser (lost on reload), with the same limits and checks as the database.
 */
async function call<R>(op: string, ...a: unknown[]): Promise<R> {
  const res = await fetch("/lab/academy/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, a }),
  });
  if (!res.ok) return { ok: false, error: "error" } as R;
  return (await res.json()) as R;
}

export function makeLabAcademy(
  seedProjects: Project[] = [],
  seedItems: Item[] = [],
): AcademyHandlers {
  let projects = [...seedProjects];
  let items = [...seedItems];
  const seen = new Map<string, Paper>();
  const now = () => new Date().toISOString();
  const id = () => crypto.randomUUID();
  const count = (pid: string | null) =>
    items.filter((i) => i.projectId === pid).length;
  const list = (pid: string | null) =>
    items
      .filter((i) => i.projectId === pid)
      .sort(
        (a, b) =>
          a.section.localeCompare(b.section) ||
          a.createdAt.localeCompare(b.createdAt),
      );
  const projectList = () =>
    projects
      .map((p) => ({ ...p, items: count(p.id) }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const touch = (pid: string | null) => {
    projects = projects.map((p) =>
      p.id === pid ? { ...p, updatedAt: now() } : p,
    );
  };

  return {
    chat: (...a) => call<ChatResult>("chat", ...a),
    lesson: (...a) => call<LessonResult>("lesson", ...a),
    check: (...a) => call<CheckResult>("check", ...a),
    search: async (...a) => {
      const r = await call<SearchResult>("search", ...a);
      if (r.ok) for (const p of r.papers) seen.set(p.id, p);
      return r;
    },
    explain: (...a) => call<PaperResult>("explain", ...a),
    ideas: (...a) => call<IdeasResult>("ideas", ...a),
    saveProject: async (pid, title, question) => {
      const t = title.replace(/\s+/g, " ").trim();
      if (t.length < 1 || t.length > 120)
        return { ok: false, error: "badTitle" };
      if (pid) {
        if (!projects.some((p) => p.id === pid))
          return { ok: false, error: "notFound" };
        projects = projects.map((p) =>
          p.id === pid
            ? {
                ...p,
                title: t,
                question: question.trim() || null,
                updatedAt: now(),
              }
            : p,
        );
        return { ok: true, id: pid, projects: projectList() };
      }
      if (projects.length >= 30) return { ok: false, error: "limit" };
      const p: Project = {
        id: id(),
        title: t,
        question: question.trim() || null,
        items: 0,
        updatedAt: now(),
      };
      projects.push(p);
      return { ok: true, id: p.id, projects: projectList() };
    },
    deleteProject: async (pid) => {
      if (!projects.some((p) => p.id === pid)) return null;
      projects = projects.filter((p) => p.id !== pid);
      items = items.filter((i) => i.projectId !== pid);
      return projectList();
    },
    items: async (pid) =>
      pid === null || projects.some((p) => p.id === pid) ? list(pid) : null,
    saveNote: async (n: NoteInput) => {
      if (!n.projectId || !projects.some((p) => p.id === n.projectId))
        return { ok: false, error: "notFound" };
      const url = n.url.trim();
      if ((n.kind === "link" || url) && !/^https?:\/\/\S+$/.test(url))
        return { ok: false, error: "badUrl" };
      const title = n.title.trim() || (url ? new URL(url).hostname : "");
      if (!title || title.length > 300) return { ok: false, error: "badTitle" };
      if (n.body.length > 8000) return { ok: false, error: "tooLong" };
      const fields = {
        section: n.section.trim(),
        title,
        body: n.body.trim(),
        url: url ? url.replace(/^http:/, "https:") : null,
        byAi: n.byAi,
        updatedAt: now(),
      };
      if (n.id)
        items = items.map((i) => (i.id === n.id ? { ...i, ...fields } : i));
      else {
        if (count(n.projectId) >= 300) return { ok: false, error: "limit" };
        items.push({
          id: id(),
          projectId: n.projectId,
          kind: n.kind,
          sourceId: null,
          paper: null,
          createdAt: now(),
          ...fields,
        });
      }
      touch(n.projectId);
      return { ok: true, items: list(n.projectId) };
    },
    savePaper: async (pid, paperId, section, note) => {
      const paper = seen.get(paperId);
      if (!paper || !projects.some((p) => p.id === pid))
        return { ok: false, error: "notFound" };
      if (items.some((i) => i.projectId === pid && i.sourceId === paperId))
        return { ok: false, error: "exists" };
      items.push({
        id: id(),
        projectId: pid,
        kind: "paper",
        section,
        title: paper.title,
        body: note,
        byAi: false,
        url: paper.url,
        sourceId: paper.id,
        paper: { ...paper, abstract: null },
        createdAt: now(),
        updatedAt: now(),
      });
      touch(pid);
      return { ok: true, items: list(pid) };
    },
    saveDiscovery: async (title, body, url) => {
      if (count(null) >= 200) return { ok: false, error: "limit" };
      items.push({
        id: id(),
        projectId: null,
        kind: "discovery",
        section: "",
        title: title.slice(0, 300),
        body,
        byAi: true,
        url,
        sourceId: null,
        paper: null,
        createdAt: now(),
        updatedAt: now(),
      });
      return { ok: true, items: list(null) };
    },
    deleteItem: async (iid, pid) => {
      if (!items.some((i) => i.id === iid)) return null;
      items = items.filter((i) => i.id !== iid);
      return list(pid);
    },
  };
}
