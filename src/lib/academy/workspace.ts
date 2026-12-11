import { cite, type CiteStyle } from './cite'
import type { Paper } from './sources'

/** A research project's items, and turning a project into a document to download. Pure. */

export type ItemKind = 'note' | 'paper' | 'link' | 'discovery'
export type Item = {
  id: string
  projectId: string | null
  kind: ItemKind
  section: string
  title: string
  body: string
  byAi: boolean
  url: string | null
  sourceId: string | null
  paper: Paper | null
  createdAt: string
  updatedAt: string
}
export type Project = { id: string; title: string; question: string | null; items: number; updatedAt: string }

/** Items grouped by section, in the order sections first appear; items without a section come first. */
export function bySection(items: Item[]): { section: string; items: Item[] }[] {
  const groups = new Map<string, Item[]>()
  for (const it of [...items].sort((a, b) => (a.section ? 1 : 0) - (b.section ? 1 : 0))) {
    const g = groups.get(it.section) ?? []
    g.push(it)
    groups.set(it.section, g)
  }
  return [...groups].map(([section, list]) => ({ section, items: list }))
}

/** The section names already used in a project, for the "section" box. */
export const sectionNames = (items: Item[]) => [...new Set(items.map((i) => i.section).filter(Boolean))].sort()

export type ExportLabels = {
  question: string
  untitled: string
  byAi: string
  references: string
  made: string
}

/** The project as Markdown: sections, notes (AI ones marked), links, and a reference list built from the papers. */
export function projectMarkdown(project: Project, items: Item[], style: CiteStyle, t: ExportLabels, today: string): string {
  const out: string[] = [`# ${project.title}`, '']
  if (project.question) out.push(`**${t.question}:** ${project.question}`, '')
  for (const g of bySection(items)) {
    if (g.section) out.push(`## ${g.section}`, '')
    for (const it of g.items) {
      if (it.kind === 'paper' && it.paper) {
        out.push(`- ${cite(it.paper, style)}`)
        if (it.body) out.push(`  ${it.body.replace(/\n/g, '\n  ')}`)
        out.push('')
        continue
      }
      out.push(`### ${it.title}${it.byAi ? ` (${t.byAi})` : ''}`)
      if (it.body) out.push('', it.body)
      if (it.url) out.push('', `<${it.url}>`)
      out.push('')
    }
    out.push('')
  }
  const papers = items.filter((i) => i.paper).map((i) => cite(i.paper as Paper, style)).sort((a, b) => a.localeCompare(b))
  if (papers.length) out.push(`## ${t.references}`, '', ...papers.map((p) => `- ${p}`), '')
  out.push('---', `${t.made} ${today}`)
  return out.join('\n').replace(/\n{3,}/g, '\n\n')
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The same document as a simple web page that Word opens (.doc). */
export function projectHtml(project: Project, items: Item[], style: CiteStyle, t: ExportLabels, today: string): string {
  const out: string[] = [`<h1>${esc(project.title)}</h1>`]
  if (project.question) out.push(`<p><b>${esc(t.question)}:</b> ${esc(project.question)}</p>`)
  for (const g of bySection(items)) {
    if (g.section) out.push(`<h2>${esc(g.section)}</h2>`)
    for (const it of g.items) {
      if (it.kind === 'paper' && it.paper) {
        out.push(`<p>${esc(cite(it.paper, style))}</p>`)
        if (it.body) out.push(`<p style="margin-left:2em">${esc(it.body).replace(/\n/g, '<br>')}</p>`)
        continue
      }
      out.push(`<h3>${esc(it.title)}${it.byAi ? ` <i>(${esc(t.byAi)})</i>` : ''}</h3>`)
      if (it.body) out.push(`<p>${esc(it.body).replace(/\n/g, '<br>')}</p>`)
      if (it.url) out.push(`<p><a href="${esc(it.url)}">${esc(it.url)}</a></p>`)
    }
  }
  const papers = items.filter((i) => i.paper).map((i) => cite(i.paper as Paper, style)).sort((a, b) => a.localeCompare(b))
  if (papers.length) out.push(`<h2>${esc(t.references)}</h2>`, ...papers.map((p) => `<p>${esc(p)}</p>`))
  out.push(`<hr><p>${esc(t.made)} ${esc(today)}</p>`)
  return `<html><head><meta charset="utf-8"><title>${esc(project.title)}</title></head><body style="font-family:Calibri,'Noto Sans Bengali',sans-serif">${out.join('\n')}</body></html>`
}

/** A file name with letters, digits, spaces and . _ - only. */
export function fileName(title: string, ext: string): string {
  const base = title.replace(/[^\p{L}\p{M}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'BiLuna research'
  return `${base}.${ext}`
}
