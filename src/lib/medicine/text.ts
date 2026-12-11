import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { Finding } from './logic'

/** One safety finding in plain words, in the page's language. */
export function findingText(f: Finding, t: Dictionary['medicine']): string {
  const list = f.medicines.join(', ')
  return f.kind === 'duplicate'
    ? t.safetyDuplicate.replaceAll('{ing}', f.ingredient).replace('{list}', list)
    : t.safetyAllergy.replace('{allergy}', f.allergy).replace('{list}', list)
}
