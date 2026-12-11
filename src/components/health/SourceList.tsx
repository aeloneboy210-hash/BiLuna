import { localDigits, type Lang } from '@/lib/i18n/lang'
import { cardMeta, type CardId } from '@/lib/knowledge/catalog'

/** "📚 Based on" under an answer: the guideline pages BiLuna read before answering, each opening in a new tab. */
export function SourceList({
  ids,
  checked = [],
  lang,
  title,
  note,
  checkedText,
  doctorChecks = {},
  doctorText,
  noteSome,
  noteAll,
}: {
  ids: CardId[]
  /** The cards the answer was checked against and agrees with: marked ✔. */
  checked?: CardId[]
  lang: Lang
  title: string
  note: string
  /** "✔ Answer checked against {n} of {m} guidelines" */
  checkedText?: string
  /** Cards a checked doctor has read at their current text (Continuous Knowledge Updates): marked 🩺 with the name. */
  doctorChecks?: Partial<Record<CardId, { doctorName: string }>>
  /** "🩺 Checked by a doctor" */
  doctorText?: string
  /** The note when some (or all) of the topics were checked by a doctor. */
  noteSome?: string
  noteAll?: string
}) {
  const sources = ids.flatMap((id) => cardMeta(id)?.sources ?? [])
  const unique = sources.filter((s, i) => sources.findIndex((o) => o.url === s.url) === i)
  if (!unique.length) return null
  const topics = ids.map((id) => (cardMeta(id) ? `${checked.includes(id) ? '✔ ' : ''}${cardMeta(id)!.title[lang]}` : null)).filter(Boolean)
  const byDoctor = ids.filter((id) => cardMeta(id) && doctorChecks[id])
  const shownNote =
    byDoctor.length === 0 ? note : byDoctor.length === ids.filter((id) => cardMeta(id)).length ? (noteAll ?? note) : (noteSome ?? note)
  return (
    <div lang={lang} className="mt-2 border-t border-line pt-2">
      <p className="text-xs font-semibold text-muted">
        <span aria-hidden>📚 </span>
        {title}: {topics.join(' · ')}
      </p>
      <ul className="mt-1 flex flex-wrap gap-1.5">
        {unique.map((s) => (
          <li key={s.url}>
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center rounded-full border border-tint bg-soft px-3 text-xs font-semibold text-brand hover:bg-tint"
            >
              {s.name}
              <span aria-hidden className="ml-1">
                ↗
              </span>
            </a>
          </li>
        ))}
      </ul>
      {checked.length && checkedText ? (
        <p className="mt-1 text-xs font-semibold text-ok">
          {localDigits(
            checkedText.replace('{n}', String(checked.filter((id) => ids.includes(id)).length)).replace('{m}', String(ids.length)),
            lang,
          )}
        </p>
      ) : null}
      {byDoctor.length && doctorText ? (
        <p className="mt-1 text-xs font-semibold text-ok">
          {doctorText}: {byDoctor.map((id) => `${cardMeta(id)!.title[lang]} (${doctorChecks[id]!.doctorName})`).join(' · ')}
        </p>
      ) : null}
      <p className="mt-1 text-[0.7rem] text-muted">{shownNote}</p>
    </div>
  )
}
