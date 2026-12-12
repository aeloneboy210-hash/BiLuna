"use client";

import { createContext } from "react";
import {
  checkAnswerAction,
  deleteItemAction,
  deleteProjectAction,
  explainPaperAction,
  chatAction,
  ideasAction,
  itemsAction,
  lessonAction,
  saveDiscoveryAction,
  saveNoteAction,
  savePaperAction,
  saveProjectAction,
  searchPapersAction,
} from "@/lib/academy/actions";
import type {
  ChatResult,
  CheckResult,
  IdeasResult,
  LessonResult,
  PaperResult,
  SearchResult,
} from "@/lib/academy/core";
import type { SaveError } from "@/lib/academy/logic";
import type { Item, Project } from "@/lib/academy/workspace";

export type NoteInput = {
  id: string | null;
  projectId: string | null;
  kind: "note" | "link";
  section: string;
  title: string;
  body: string;
  url: string;
  byAi: boolean;
};
export type ProjectSave =
  | { ok: true; id: string; projects: Project[] }
  | { ok: false; error: SaveError };
export type ItemsSave =
  { ok: true; items: Item[] } | { ok: false; error: SaveError };

/**
 * What the Academy screens call. The real page uses the server actions; the no-sign-in preview page passes versions
 * that use the real search and AI through a preview-only route and keep the workspace in the browser.
 */
export type AcademyHandlers = {
  chat: (
    question: string,
    level: string,
    history: { q: string; a: string }[],
    site: string,
  ) => Promise<ChatResult>;
  lesson: (
    concept: string,
    level: string,
    site: string,
  ) => Promise<LessonResult>;
  check: (
    concept: string,
    question: string,
    answer: string,
    attempt: string,
    site: string,
  ) => Promise<CheckResult>;
  search: (
    q: string,
    sort: string,
    fromYear: string | null,
  ) => Promise<SearchResult>;
  explain: (
    paperId: string,
    level: string,
    site: string,
  ) => Promise<PaperResult>;
  ideas: (
    q: string,
    sort: string,
    fromYear: string | null,
    site: string,
  ) => Promise<IdeasResult>;
  saveProject: (
    id: string | null,
    title: string,
    question: string,
  ) => Promise<ProjectSave>;
  deleteProject: (id: string) => Promise<Project[] | null>;
  items: (projectId: string | null) => Promise<Item[] | null>;
  saveNote: (input: NoteInput) => Promise<ItemsSave>;
  savePaper: (
    projectId: string,
    paperId: string,
    section: string,
    note: string,
  ) => Promise<ItemsSave>;
  saveDiscovery: (
    title: string,
    body: string,
    url: string | null,
  ) => Promise<ItemsSave>;
  deleteItem: (id: string, projectId: string | null) => Promise<Item[] | null>;
};

export const AcademyHandlersContext = createContext<AcademyHandlers>({
  chat: chatAction,
  lesson: lessonAction,
  check: checkAnswerAction,
  search: searchPapersAction,
  explain: explainPaperAction,
  ideas: ideasAction,
  saveProject: saveProjectAction,
  deleteProject: deleteProjectAction,
  items: itemsAction,
  saveNote: saveNoteAction,
  savePaper: savePaperAction,
  saveDiscovery: saveDiscoveryAction,
  deleteItem: deleteItemAction,
});

export {
  fieldClass,
  primarySmall,
  secondarySmall,
  smallButton,
} from "@/components/pharmacy/handlers";
