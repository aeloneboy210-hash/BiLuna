import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { Finding } from './logic'

/** One safety finding in plain words, in the page's language. */
export function findingText(f: Finding, t: Dictionary['medicine']): string {
  const list = f.medicines.join(', ')
  switch (f.kind) {
    case 'duplicate':
      return t.safetyDuplicate.replaceAll('{ing}', f.ingredient).replace('{list}', list)
    case 'sameGroup':
      return t.safetySameGroup.replace('{group}', t.groups[f.group]).replace('{list}', list)
    case 'allergy':
      return t.safetyAllergy.replace('{allergy}', f.allergy).replace('{list}', list)
    case 'allergyGroup':
      return t.safetyAllergyGroup.replace('{allergy}', f.allergy).replace('{group}', t.groups[f.group]).replace('{list}', list)
  }
}

/** A stable key for a finding in a list. */
export function findingKey(f: Finding): string {
  return [f.kind, 'ingredient' in f ? f.ingredient : '', 'allergy' in f ? f.allergy : '', 'group' in f ? f.group : ''].join('|')
}
