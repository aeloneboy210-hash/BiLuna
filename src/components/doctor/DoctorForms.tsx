'use client'

import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { SPECIALTIES } from '@/lib/doctor/apply'
import {
  applyAsDoctor,
  decideDoctor,
  updateDoctorProfile,
  type ApplyState,
  type DecisionState,
  type ProfileState,
} from '@/lib/doctor/actions'
import { BIO_MAX } from '@/lib/doctor/profile'
import { reviewCard, type CardReviewState } from '@/lib/knowledge/review-actions'
import type { Dictionary } from '@/lib/i18n/dictionaries'

const field = 'min-h-12 w-full rounded-xl border border-field bg-ground px-3.5 text-base text-ink placeholder:text-muted'
const check = 'mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-brand)]'

function Message({ text }: { text: string | null }) {
  return (
    <p role="alert" aria-live="polite" className="min-h-5 text-sm font-semibold text-danger">
      {text}
    </p>
  )
}

type Start = { specialty?: string; bmdc?: string; workplace?: string; languages?: string[] }

/** Specialty, BMDC number, workplace and languages. Used to join, and to send again after a "not approved". */
export function DoctorJoinForm({ t, start = {} }: { t: Dictionary['joinDoctor']; start?: Start }) {
  const [state, action, pending] = useActionState<ApplyState, FormData>(applyAsDoctor, { error: null })
  const langs = start.languages ?? []
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="specialty" className="text-sm font-semibold">
          {t.specialty}
        </label>
        <select id="specialty" name="specialty" required defaultValue={start.specialty ?? ''} className={field}>
          <option value="" disabled>
            {t.chooseSpecialty}
          </option>
          {SPECIALTIES.map((s) => (
            <option key={s} value={s}>
              {t.specialties[s]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="bmdc" className="text-sm font-semibold">
          {t.bmdc}
        </label>
        <input
          id="bmdc"
          name="bmdc"
          required
          maxLength={14}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          defaultValue={start.bmdc ?? ''}
          aria-describedby="bmdc-hint"
          className={field}
        />
        <p id="bmdc-hint" className="text-xs text-muted">
          {t.bmdcHint}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="workplace" className="text-sm font-semibold">
          {t.workplace}
        </label>
        <input
          id="workplace"
          name="workplace"
          required
          minLength={2}
          maxLength={120}
          defaultValue={start.workplace ?? ''}
          className={field}
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">{t.languages}</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex min-h-11 items-center gap-3 text-ink">
            <input
              type="checkbox"
              name="languages"
              value="bn"
              defaultChecked={langs.includes('bn') || langs.length === 0}
              className={check}
            />
            বাংলা
          </label>
          <label className="flex min-h-11 items-center gap-3 text-ink">
            <input type="checkbox" name="languages" value="en" defaultChecked={langs.includes('en')} className={check} />
            English
          </label>
        </div>
      </fieldset>
      <Message text={state.error} />
      <Button type="submit" disabled={pending}>
        {pending ? t.sending : t.submit}
      </Button>
    </form>
  )
}

/** Approve, or Reject with a reason the doctor will see. */
export function DecisionForm({
  t,
  doctorId,
  current,
}: {
  t: Dictionary['admin']
  doctorId: string
  current: 'pending' | 'approved' | 'rejected'
}) {
  const [state, action, pending] = useActionState<DecisionState, FormData>(decideDoctor, { error: null })
  const [open, setOpen] = useState(current === 'pending')
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 self-start text-sm font-semibold text-brand hover:underline">
        {t.undo}
      </button>
    )
  }
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="doctor" value={doctorId} />
      <div className="flex flex-col gap-2">
        <label htmlFor={`reason-${doctorId}`} className="text-sm font-semibold">
          {t.reason}
        </label>
        <textarea id={`reason-${doctorId}`} name="reason" maxLength={300} rows={2} className={`${field} py-2.5`} />
      </div>
      <Message text={state.error} />
      <div className="flex flex-wrap gap-3">
        {current === 'approved' ? null : (
          <Button type="submit" name="decision" value="approved" disabled={pending}>
            ✅ {pending ? t.saving : t.approve}
          </Button>
        )}
        {current === 'rejected' ? null : (
          <Button type="submit" name="decision" value="rejected" variant="secondary" disabled={pending}>
            ✖ {pending ? t.saving : t.reject}
          </Button>
        )}
      </div>
    </form>
  )
}

/** The doctor's own profile: workplace, languages and a short "about me". Specialty and BMDC stay as checked. */
export function DoctorProfileForm({
  t,
  start,
}: {
  t: Dictionary['doctor']['profile']
  start: { workplace: string; languages: string[]; bio: string | null }
}) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateDoctorProfile, { error: null, saved: false })
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="workplace" className="text-sm font-semibold">
          {t.workplace}
        </label>
        <input id="workplace" name="workplace" required minLength={2} maxLength={120} defaultValue={start.workplace} className={field} />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">{t.languages}</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex min-h-11 items-center gap-3 text-ink">
            <input type="checkbox" name="languages" value="bn" defaultChecked={start.languages.includes('bn')} className={check} />
            বাংলা
          </label>
          <label className="flex min-h-11 items-center gap-3 text-ink">
            <input type="checkbox" name="languages" value="en" defaultChecked={start.languages.includes('en')} className={check} />
            English
          </label>
        </div>
      </fieldset>
      <div className="flex flex-col gap-2">
        <label htmlFor="bio" className="text-sm font-semibold">
          {t.bio}
        </label>
        <textarea
          id="bio"
          name="bio"
          rows={4}
          maxLength={BIO_MAX}
          defaultValue={start.bio ?? ''}
          aria-describedby="bio-hint"
          className={`${field} py-2.5`}
        />
        <p id="bio-hint" className="text-xs text-muted">
          {t.bioHint}
        </p>
      </div>
      <Message text={state.error} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t.saving : t.save}
        </Button>
        {state.saved && !pending ? (
          <span role="status" className="text-sm font-semibold text-brand">
            ✓ {t.saved}
          </span>
        ) : null}
      </div>
    </form>
  )
}

/**
 * One guideline card at a time: big "Looks right", "Needs a change" (opens a note box) and "Skip". After saving,
 * the next card that is waiting opens by itself.
 */
export function CardReviewForm({
  cardId,
  t,
  startNote,
  skipHref,
}: {
  cardId: string
  t: Dictionary['doctor']['cards']
  startNote: string | null
  /** The next card, for "Skip" (null when this is the last one). */
  skipHref: string | null
}) {
  const [state, action, pending] = useActionState<CardReviewState, FormData>(reviewCard, { error: null, saved: false })
  const [writing, setWriting] = useState(!!startNote)
  const big = 'flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl px-5 text-base font-bold disabled:opacity-60'
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="card" value={cardId} />
      {writing ? (
        <>
          <label htmlFor={`note-${cardId}`} className="text-sm font-semibold text-ink">
            {t.notePlaceholder}
          </label>
          <textarea
            id={`note-${cardId}`}
            name="note"
            rows={3}
            maxLength={1000}
            autoFocus
            defaultValue={startNote ?? ''}
            className={`${field} py-2.5`}
          />
          <Message text={state.error} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="submit" name="verdict" value="change" disabled={pending} className={`${big} bg-warn text-white hover:opacity-90`}>
              ✎ {t.sendChange}
            </button>
            <button
              type="button"
              onClick={() => setWriting(false)}
              className={`${big} border border-line bg-surface text-body hover:bg-soft sm:flex-none`}
            >
              {t.cancel}
            </button>
          </div>
        </>
      ) : (
        <>
          <Message text={state.error} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="submit" name="verdict" value="ok" disabled={pending} className={`${big} bg-brand text-on-brand hover:bg-aqua`}>
              ✓ {t.looksRight}
            </button>
            <button
              type="button"
              onClick={() => setWriting(true)}
              disabled={pending}
              className={`${big} border-2 border-warn bg-surface text-warn hover:bg-warn/10`}
            >
              ✎ {t.needsChange}
            </button>
          </div>
          {skipHref ? (
            <a href={skipHref} className="self-center text-sm font-semibold text-muted hover:text-brand">
              {t.skip} →
            </a>
          ) : null}
        </>
      )}
    </form>
  )
}
