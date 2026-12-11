import type { Paper } from './sources'

/**
 * Reference-list entries built by code from the paper's own details, never by the AI. Plain text, so they paste
 * anywhere; italics are left to the person's word processor. Names are split on the last word, which is right for
 * most names but not all, so the screen asks people to check names before handing work in.
 */

export const CITE_STYLES = ['apa', 'mla', 'ieee', 'harvard'] as const
export type CiteStyle = (typeof CITE_STYLES)[number]

type Name = { family: string; given: string[] }

export function splitName(full: string): Name {
  const parts = full.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
  if (parts.length <= 1) return { family: parts[0] ?? '', given: [] }
  return { family: parts[parts.length - 1], given: parts.slice(0, -1) }
}

/** "John Adam" → ["J.", "A."]; "Jean-Paul" → ["J.-P."]. */
function initials(given: string[]): string[] {
  return given.map((g) =>
    g
      .split('-')
      .map((x) => (x ? `${x.replace(/\.$/, '')[0].toUpperCase()}.` : ''))
      .join('-'),
  )
}

const end = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`)
const link = (p: Paper) => (p.doi ? `https://doi.org/${p.doi}` : p.url)

function apaName(n: Name) {
  return n.given.length ? `${n.family}, ${initials(n.given).join(' ')}` : n.family
}

function apa(p: Paper): string {
  const names = p.authors.map((a) => apaName(splitName(a)))
  let who = ''
  if (names.length === 1) who = names[0]
  else if (p.authorsCut) who = `${names.slice(0, 19).join(', ')}, . . . ${names[names.length - 1]}`
  else if (names.length > 1) who = `${names.slice(0, -1).join(', ')}, & ${names[names.length - 1]}`
  const year = `(${p.year ?? 'n.d.'})`
  const head = who ? `${end(who)} ${year}.` : `${end(p.title)} ${year}.`
  const title = who ? ` ${end(p.title)}` : ''
  let where = ''
  if (p.venue) {
    where = ` ${p.venue}`
    if (p.volume) where += `, ${p.volume}${p.issue ? `(${p.issue})` : ''}`
    if (p.pages) where += `, ${p.pages}`
    where += '.'
  }
  return `${head}${title}${where} ${link(p)}`.trim()
}

function mla(p: Paper): string {
  const ns = p.authors.map(splitName)
  const first = ns[0] ? (ns[0].given.length ? `${ns[0].family}, ${ns[0].given.join(' ')}` : ns[0].family) : ''
  let who = first
  if (ns.length === 2) who = `${first}, and ${[...ns[1].given, ns[1].family].join(' ')}`
  if (ns.length > 2) who = `${first}, et al`
  const parts: string[] = []
  if (p.venue) parts.push(p.venue)
  if (p.volume) parts.push(`vol. ${p.volume}`)
  if (p.issue) parts.push(`no. ${p.issue}`)
  if (p.year) parts.push(String(p.year))
  if (p.pages) parts.push(`${p.pages.includes('–') ? 'pp.' : 'p.'} ${p.pages}`)
  parts.push(link(p))
  return `${who ? `${end(who)} ` : ''}“${end(p.title)}” ${end(parts.join(', '))}`
}

function ieee(p: Paper): string {
  const ns = p.authors.map((a) => {
    const n = splitName(a)
    return [...initials(n.given), n.family].join(' ')
  })
  let who = ''
  if (ns.length > 6 || p.authorsCut) who = `${ns[0]} et al.`
  else if (ns.length === 1) who = ns[0]
  else if (ns.length === 2) who = `${ns[0]} and ${ns[1]}`
  else if (ns.length > 2) who = `${ns.slice(0, -1).join(', ')}, and ${ns[ns.length - 1]}`
  const parts = [`“${p.title},”`]
  if (p.venue) parts.push(`${p.venue},`)
  if (p.volume) parts.push(`vol. ${p.volume},`)
  if (p.issue) parts.push(`no. ${p.issue},`)
  if (p.pages) parts.push(`${p.pages.includes('–') ? 'pp.' : 'p.'} ${p.pages},`)
  parts.push(p.doi ? `${p.year ?? 'n.d.'}, doi: ${p.doi}.` : `${p.year ?? 'n.d.'}. [Online]. Available: ${p.url}`)
  return `${who ? `${who}, ` : ''}${parts.join(' ')}`
}

function harvard(p: Paper): string {
  const ns = p.authors.map((a) => {
    const n = splitName(a)
    return n.given.length ? `${n.family}, ${initials(n.given).join('')}` : n.family
  })
  let who = ''
  if (ns.length >= 4 || p.authorsCut) who = `${ns[0]} et al.`
  else if (ns.length === 1) who = ns[0]
  else if (ns.length > 1) who = `${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`
  let s = `${who ? `${who} ` : ''}(${p.year ?? 'n.d.'}) ‘${p.title}’`
  if (p.venue) {
    s += `, ${p.venue}`
    if (p.volume) s += `, ${p.volume}${p.issue ? `(${p.issue})` : ''}`
    if (p.pages) s += `, ${p.pages.includes('–') ? 'pp.' : 'p.'} ${p.pages}`
  }
  s += p.doi ? `. doi: ${p.doi}.` : `. Available at: ${p.url}.`
  return s
}

export function cite(p: Paper, style: CiteStyle): string {
  if (style === 'mla') return mla(p)
  if (style === 'ieee') return ieee(p)
  if (style === 'harvard') return harvard(p)
  return apa(p)
}
