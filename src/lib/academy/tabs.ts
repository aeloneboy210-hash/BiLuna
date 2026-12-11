/** The four parts of the Academy page, in order; `?tab=` picks the one that opens first. */
export const ACADEMY_TABS = ['explore', 'research', 'workspace', 'learn'] as const
export type AcademyTab = (typeof ACADEMY_TABS)[number]

export const parseTab = (v: unknown): AcademyTab => ((ACADEMY_TABS as readonly string[]).includes(String(v)) ? (v as AcademyTab) : 'explore')
