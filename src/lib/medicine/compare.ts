import { brandsIn } from './brands'
import { GENERICS } from './generics'
import { safetyFindings, type Finding, type Medicine } from './logic'

/**
 * Medication reconciliation, the simple way: the person pastes a list from another doctor, a hospital discharge
 * paper or an old prescription, and BiLuna lines it up with their current list by active ingredient. Every result
 * is for a doctor or pharmacist to review; BiLuna never says which list is right.
 */

const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const wordIn = (word: string, text: string) =>
  new RegExp(`(?:^|[^\\p{L}\\p{M}\\p{N}])${escape(word)}(?![\\p{L}\\p{M}])`, 'u').test(text)

// Single generics only, longest first, so "levocetirizine" wins over "cetirizine".
const SINGLE = [...new Set(GENERICS.filter((g) => !g.includes('+')).map(norm))].sort((a, b) => b.length - a.length)

/** The generic names in a piece of text, e.g. "Tab. Esomeprazole 20 mg" or "Paracetamol + Caffeine". */
export function genericsIn(text: string): string[] {
  let rest = norm(text)
  const found: string[] = []
  for (const g of SINGLE) {
    if (wordIn(g, rest)) {
      found.push(g)
      rest = rest.replace(new RegExp(escape(g), 'gu'), ' ')
    }
  }
  return found
}

/** What a medicine is, by ingredient: the typed ingredient, else a generic in its name, else BiLuna's brand list. */
export function ingredientOf(name: string, typedIngredient = ''): { ingredients: string[]; from: 'typed' | 'name' | 'brand' | 'unknown' } {
  const typed = genericsIn(typedIngredient)
  if (typed.length) return { ingredients: typed, from: 'typed' }
  if (norm(typedIngredient).length >= 3) return { ingredients: [norm(typedIngredient)], from: 'typed' }
  const inName = genericsIn(name)
  if (inName.length) return { ingredients: inName, from: 'name' }
  const brand = brandsIn(name)[0]
  if (brand) return { ingredients: genericsIn(brand.ingredient).length ? genericsIn(brand.ingredient) : [norm(brand.ingredient)], from: 'brand' }
  return { ingredients: [], from: 'unknown' }
}

/** One medicine per line; numbering, bullets and "Tab."/"Cap." prefixes are removed. */
export function parseList(text: string): string[] {
  return text
    .split(/\n|;/)
    .map((l) =>
      l
        .trim()
        .replace(/^(?:[-*•▪●]|\d+[.)]|[০-৯]+[.)])\s*/u, '')
        .replace(/^(?:tab|tabs|cap|caps|syp|syr|inj|susp)\.?\s+/i, '')
        .trim(),
    )
    .filter((l) => l.length >= 2)
    .slice(0, 40)
    .map((l) => l.slice(0, 120))
}

export type CompareRow = { name: string; ingredients: string[]; from: 'typed' | 'name' | 'brand' | 'unknown' }

export type Comparison = {
  /** Same ingredient in both lists. `sameName` is false when the names differ (different brand of the same thing). */
  both: { mine: string; theirs: string; ingredients: string[]; sameName: boolean }[]
  /** Only on the other list: new medicines. */
  onlyTheirs: CompareRow[]
  /** Only on my list: not on the other list. */
  onlyMine: CompareRow[]
  /** Lines BiLuna could not identify, so it could not line them up. */
  unknown: string[]
  /** Possible concerns across the two lists (same group, allergy), from the regular safety check. */
  concerns: Finding[]
}

/** Lines up the current medicines with a pasted list, by active ingredient. */
export function compareLists(mine: Medicine[], pasted: string, allergies: string | null, day: string): Comparison {
  const mineRows = mine.map((m) => ({ m, ...ingredientOf(m.name, m.ingredient) }))
  const theirRows: CompareRow[] = parseList(pasted).map((name) => ({ name, ...ingredientOf(name) }))

  const overlap = (a: string[], b: string[]) => a.some((x) => b.includes(x))
  const both: Comparison['both'] = []
  const matchedMine = new Set<string>()
  const onlyTheirs: CompareRow[] = []
  const unknown: string[] = []

  for (const row of theirRows) {
    const hit =
      row.ingredients.length > 0
        ? mineRows.find((r) => overlap(r.ingredients, row.ingredients))
        : mineRows.find((r) => norm(r.m.name) && norm(row.name).startsWith(norm(r.m.name)))
    if (hit) {
      matchedMine.add(hit.m.id)
      both.push({
        mine: hit.m.name,
        theirs: row.name,
        ingredients: hit.ingredients.length ? hit.ingredients : row.ingredients,
        sameName: norm(row.name).startsWith(norm(hit.m.name)),
      })
    } else if (row.from === 'unknown') {
      unknown.push(row.name)
    } else {
      onlyTheirs.push(row)
    }
  }
  const onlyMine = mineRows.filter((r) => !matchedMine.has(r.m.id)).map((r) => ({ name: r.m.name, ingredients: r.ingredients, from: r.from }))

  // Run the usual safety check over both lists together; keep only concerns that involve a new medicine.
  const newNames = new Set(onlyTheirs.map((r) => r.name))
  const combined: Medicine[] = [
    ...mine,
    ...onlyTheirs.map((r, i) => ({
      id: `new-${i}`,
      name: r.name,
      ingredient: r.ingredients.join(' + '),
      strength: '',
      instructions: '',
      times: [],
      unitsPerDose: 1,
      quantity: null,
      quantityAt: null,
      prescribedBy: '',
      startedOn: day,
      stoppedOn: null,
    })),
  ]
  const concerns = safetyFindings(combined, allergies, day).filter((f) => f.medicines.some((n) => newNames.has(n)))

  return { both, onlyTheirs, onlyMine, unknown, concerns }
}
