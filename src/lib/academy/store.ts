import 'server-only'
import { db } from '@/lib/health/chat-store'
import { saveError, type SaveError } from './logic'
import { bareDoi, cleanText, safeUrl, workId, type Paper } from './sources'
import type { Item, ItemKind, Project } from './workspace'

/** Every call runs as the signed-in person through a database function that allows only their own work (0033_academy.sql). */

type Row = {
  id: string
  project_id: string | null
  kind: ItemKind
  section: string
  title: string
  body: string
  by_ai: boolean
  url: string | null
  source_id: string | null
  meta: unknown
  created_at: string
  updated_at: string
}

/** A paper saved earlier, read back with the same care as one fresh from OpenAlex. */
export function storedPaper(meta: unknown, sourceId: string | null): Paper | null {
  if (!meta || typeof meta !== 'object' || !sourceId) return null
  const m = meta as Record<string, unknown>
  const title = cleanText(m.title, 500)
  const id = workId(sourceId)
  if (!title || !id) return null
  const doi = bareDoi(m.doi)
  const str = (v: unknown, n: number) => cleanText(v, n)
  return {
    id,
    title,
    authors: (Array.isArray(m.authors) ? m.authors : []).map((a) => cleanText(a, 120)).filter((a): a is string => Boolean(a)).slice(0, 20),
    authorsCut: m.authorsCut === true,
    year: Number.isInteger(m.year) ? (m.year as number) : null,
    venue: str(m.venue, 300),
    volume: str(m.volume, 20),
    issue: str(m.issue, 20),
    pages: str(m.pages, 45),
    doi,
    url: doi ? `https://doi.org/${doi}` : (safeUrl(m.url) ?? `https://openalex.org/${id}`),
    pdf: safeUrl(m.pdf),
    abstract: null,
    citedBy: Number.isInteger(m.citedBy) ? (m.citedBy as number) : 0,
    type: str(m.type, 40),
  }
}

/** What is stored for a saved paper: its details without the abstract (which can be long, and is fetched fresh). */
export function paperMeta(p: Paper): Omit<Paper, 'abstract'> {
  const rest: Partial<Paper> = { ...p }
  delete rest.abstract
  return rest as Omit<Paper, 'abstract'>
}

const toItem = (r: Row): Item => ({
  id: r.id,
  projectId: r.project_id,
  kind: r.kind,
  section: r.section,
  title: r.title,
  body: r.body,
  byAi: r.by_ai,
  url: r.url,
  sourceId: r.source_id,
  paper: r.kind === 'paper' ? storedPaper(r.meta, r.source_id) : null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

export async function listProjects(): Promise<Project[]> {
  const { data, error } = await (await db()).rpc('academy_projects_list')
  if (error || !Array.isArray(data)) return []
  return (data as { id: string; title: string; question: string | null; items: number; updated_at: string }[]).map((p) => ({
    id: p.id,
    title: p.title,
    question: p.question,
    items: p.items,
    updatedAt: p.updated_at,
  }))
}

export async function saveProject(id: string | null, title: string, question: string | null): Promise<{ ok: true; id: string } | { ok: false; error: SaveError }> {
  const { data, error } = await (await db()).rpc('academy_save_project', { p_id: id, p_title: title, p_question: question })
  if (error || typeof data !== 'string') return { ok: false, error: saveError(error?.message ?? '') }
  return { ok: true, id: data }
}

export async function deleteProject(id: string): Promise<boolean> {
  const { data, error } = await (await db()).rpc('academy_delete_project', { p_id: id })
  return !error && data === true
}

export async function listItems(projectId: string | null): Promise<Item[] | null> {
  const { data, error } = await (await db()).rpc('academy_items_list', { p_project: projectId })
  if (error || !Array.isArray(data)) return null
  return (data as Row[]).map(toItem)
}

export type ItemSave = {
  id: string | null
  projectId: string | null
  kind: ItemKind
  section: string
  title: string
  body: string
  byAi: boolean
  url: string | null
  paper: Paper | null
}

export async function saveItem(i: ItemSave): Promise<{ ok: true; id: string } | { ok: false; error: SaveError }> {
  const { data, error } = await (await db()).rpc('academy_save_item', {
    p_id: i.id,
    p_project: i.projectId,
    p_kind: i.kind,
    p_section: i.section,
    p_title: i.title,
    p_body: i.body,
    p_by_ai: i.byAi,
    p_url: i.url,
    p_source_id: i.paper?.id ?? null,
    p_meta: i.paper ? paperMeta(i.paper) : null,
  })
  if (error || typeof data !== 'string') return { ok: false, error: saveError(error?.message ?? '') }
  return { ok: true, id: data }
}

export async function deleteItem(id: string): Promise<boolean> {
  const { data, error } = await (await db()).rpc('academy_delete_item', { p_id: id })
  return !error && data === true
}
