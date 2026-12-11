'use server'

import { requirePortal } from '@/lib/auth/require-portal'
import { spendAiQuota } from '@/lib/health/chat-store'
import type { SaveError } from './logic'
import { runChat, runCheck, runExplain, runIdeas, runLesson, runSearch } from './core'
import type { ChatResult, CheckResult, IdeasResult, LessonResult, PaperResult, SearchResult } from './core'
import { getPaper } from './fetch'
import { safeUrl, workId } from './sources'
import { deleteItem, deleteProject, listItems, listProjects, saveItem, saveProject } from './store'
import type { Item, Project } from './workspace'

/** BiLuna Academy's server actions. Each needs a signed-in person; AI requests count in their daily allowance. */

export async function chatAction(question: string, level: string, history: { q: string; a: string }[], site: string): Promise<ChatResult> {
  await requirePortal('patient')
  return runChat(question, level, history, site, spendAiQuota)
}

export async function lessonAction(concept: string, level: string, site: string): Promise<LessonResult> {
  await requirePortal('patient')
  return runLesson(concept, level, site, spendAiQuota)
}

export async function checkAnswerAction(concept: string, question: string, answer: string, attempt: string, site: string): Promise<CheckResult> {
  await requirePortal('patient')
  return runCheck(concept, question, answer, attempt, site, spendAiQuota)
}

/** Searching papers asks no AI, so it does not count in the daily allowance. */
export async function searchPapersAction(q: string, sort: string, fromYear: string | number | null): Promise<SearchResult> {
  await requirePortal('patient')
  return runSearch(q, sort, fromYear)
}

export async function explainPaperAction(paperId: string, level: string, site: string): Promise<PaperResult> {
  await requirePortal('patient')
  return runExplain(paperId, level, site, spendAiQuota)
}

export async function ideasAction(q: string, sort: string, fromYear: string | number | null, site: string): Promise<IdeasResult> {
  await requirePortal('patient')
  return runIdeas(q, sort, fromYear, site, spendAiQuota)
}

// ---------- Research workspace ----------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const uuidOrNull = (v: unknown): string | null => (typeof v === 'string' && UUID.test(v) ? v : null)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max + 1) : '')

export async function projectsAction(): Promise<Project[]> {
  await requirePortal('patient')
  return listProjects()
}

export type ProjectSave = { ok: true; id: string; projects: Project[] } | { ok: false; error: SaveError }

export async function saveProjectAction(id: string | null, title: string, question: string): Promise<ProjectSave> {
  await requirePortal('patient')
  if (id !== null && !uuidOrNull(id)) return { ok: false, error: 'notFound' }
  const r = await saveProject(id, text(title, 120), text(question, 600) || null)
  if (!r.ok) return r
  return { ok: true, id: r.id, projects: await listProjects() }
}

export async function deleteProjectAction(id: string): Promise<Project[] | null> {
  await requirePortal('patient')
  if (!uuidOrNull(id)) return null
  if (!(await deleteProject(id))) return null
  return listProjects()
}

export async function itemsAction(projectId: string | null): Promise<Item[] | null> {
  await requirePortal('patient')
  if (projectId !== null && !uuidOrNull(projectId)) return null
  return listItems(projectId)
}

export type ItemsSave = { ok: true; items: Item[] } | { ok: false; error: SaveError }

/** A note or link the person writes, or AI text they choose to keep (marked as AI). */
export async function saveNoteAction(input: {
  id: string | null
  projectId: string | null
  kind: 'note' | 'link'
  section: string
  title: string
  body: string
  url: string
  byAi: boolean
}): Promise<ItemsSave> {
  await requirePortal('patient')
  const projectId = uuidOrNull(input.projectId)
  if (!projectId) return { ok: false, error: 'notFound' }
  if (input.id !== null && !uuidOrNull(input.id)) return { ok: false, error: 'notFound' }
  const rawUrl = text(input.url, 1000)
  const url = rawUrl ? safeUrl(rawUrl) : null
  if (rawUrl && !url) return { ok: false, error: 'badUrl' }
  if (input.kind === 'link' && !url) return { ok: false, error: 'badUrl' }
  const r = await saveItem({
    id: input.id,
    projectId,
    kind: input.kind === 'link' ? 'link' : 'note',
    section: text(input.section, 80),
    title: text(input.title, 300) || (url ? new URL(url).hostname : ''),
    body: text(input.body, 8000),
    byAi: input.byAi === true,
    url,
    paper: null,
  })
  if (!r.ok) return r
  return { ok: true, items: (await listItems(projectId)) ?? [] }
}

/** Saves a paper by its OpenAlex id; the details are fetched here, so what is stored is what the index holds. */
export async function savePaperAction(projectId: string, paperId: string, section: string, note: string): Promise<ItemsSave> {
  await requirePortal('patient')
  const project = uuidOrNull(projectId)
  const id = workId(paperId)
  if (!project || !id) return { ok: false, error: 'notFound' }
  const paper = await getPaper(id)
  if (!paper) return { ok: false, error: 'failed' }
  const r = await saveItem({
    id: null,
    projectId: project,
    kind: 'paper',
    section: text(section, 80),
    title: paper.title.slice(0, 300),
    body: text(note, 8000),
    byAi: false,
    url: paper.url,
    paper,
  })
  if (!r.ok) return r
  return { ok: true, items: (await listItems(project)) ?? [] }
}

/** A discovery from the Curiosity Explorer: its title, the AI explanation (marked as AI) and the encyclopedia link. */
export async function saveDiscoveryAction(title: string, body: string, url: string | null): Promise<ItemsSave> {
  await requirePortal('patient')
  const link = url ? safeUrl(url) : null
  if (url && (!link || !/^https:\/\/(en|bn)\.wikipedia\.org\//.test(link))) return { ok: false, error: 'badUrl' }
  const r = await saveItem({
    id: null,
    projectId: null,
    kind: 'discovery',
    section: '',
    title: text(title, 300),
    body: text(body, 8000),
    byAi: true,
    url: link,
    paper: null,
  })
  if (!r.ok) return r
  return { ok: true, items: (await listItems(null)) ?? [] }
}

export async function deleteItemAction(id: string, projectId: string | null): Promise<Item[] | null> {
  await requirePortal('patient')
  if (!uuidOrNull(id) || (projectId !== null && !uuidOrNull(projectId))) return null
  if (!(await deleteItem(id))) return null
  return listItems(projectId)
}
