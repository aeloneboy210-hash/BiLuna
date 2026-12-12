import type { ModuleId } from './modules'
import type { IconName } from './ui/icons'

export type FeatureId =
  | 'ask'
  | 'body'
  | 'report'
  | 'prescription'
  | 'translate'
  | 'prep'
  | 'profile'
  | 'medicine'
  | 'navigator'
  | 'academy'
  | 'economics'
  | 'wellness'
  | 'careers'

export type Feature = { id: FeatureId; module: ModuleId; icon: IconName; ready: boolean }

/** The feature cards on the Features page, grouped by module in this order. Words live in the dictionary. */
export const FEATURES: readonly Feature[] = [
  { id: 'ask', module: 'health', icon: 'chat', ready: true },
  { id: 'body', module: 'health', icon: 'skullSearch', ready: true },
  { id: 'report', module: 'health', icon: 'activity', ready: true },
  { id: 'prescription', module: 'health', icon: 'pill', ready: true },
  { id: 'translate', module: 'health', icon: 'book', ready: true },
  { id: 'prep', module: 'health', icon: 'stethoscope', ready: true },
  { id: 'profile', module: 'intelligence', icon: 'user', ready: true },
  { id: 'medicine', module: 'medicine', icon: 'pill', ready: true },
  { id: 'navigator', module: 'navigator', icon: 'hospital', ready: true },
  { id: 'academy', module: 'academy', icon: 'brain', ready: true },
  { id: 'economics', module: 'economics', icon: 'coins', ready: true },
  { id: 'wellness', module: 'wellness', icon: 'leaf', ready: false },
  { id: 'careers', module: 'careers', icon: 'briefcase', ready: false },
]

/** Features that open as a tool inside the chat (`/patient?f=…`). */
const CHAT_TOOLS = ['body', 'report', 'prescription', 'translate', 'prep'] as const
export type ChatTool = (typeof CHAT_TOOLS)[number]

export function featureHref(f: Feature): string {
  if (!f.ready) return `/roadmap#${f.module}`
  if (f.id === 'ask') return '/patient'
  if (f.id === 'profile') return '/patient/intelligence'
  if (f.id === 'medicine') return '/patient/medicine'
  if (f.id === 'academy') return '/patient/academy'
  if (f.id === 'navigator') return '/patient/navigator'
  if (f.id === 'economics') return '/patient/economics'
  return `/patient?f=${f.id}`
}

/** A `?f=` value from the address bar, kept only if it is a chat tool. */
export function parseFeature(value: unknown): ChatTool | null {
  return typeof value === 'string' && (CHAT_TOOLS as readonly string[]).includes(value) ? (value as ChatTool) : null
}

/** Which panel the chat opens first for a feature: the 3D body picker, the upload box, or none. */
export function featurePanel(tool: ChatTool): 'picker' | 'attach' | null {
  if (tool === 'body') return 'picker'
  if (tool === 'prep') return null
  return 'attach'
}
