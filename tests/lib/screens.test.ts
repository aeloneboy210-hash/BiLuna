// Renders small screens to HTML and checks what a person would read. No JSX here: plain createElement.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DoctorReply } from '@/components/consult/DoctorReply'
import { DoctorTabs } from '@/components/doctor/DoctorTabs'
import { dictionaries } from '@/lib/i18n/dictionaries'

// The conversation's server actions need a signed-in request; screen tests only render, so they stand in here.
vi.mock('@/lib/consult/thread-actions', () => ({
  loadThread: async () => null,
  sendThreadMessage: async () => ({ ok: false, error: 'failed' }),
}))

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

describe('doctor home tabs', () => {
  const render = (tab: 'new' | 'answered') =>
    renderToStaticMarkup(
      createElement(DoctorTabs, {
        tab,
        counts: { new: 2, answered: 5 },
        labels: { new: dictionaries.en.doctor.tabNew, answered: dictionaries.en.doctor.tabAnswered },
        label: dictionaries.en.doctor.title,
      }),
    )

  test('both tabs show with their counts', () => {
    expect(text(render('new'))).toBe('New 2 Answered 5')
  })

  test('New links to the plain doctor home, Answered to ?tab=answered', () => {
    const html = render('new')
    expect(html).toContain('href="/doctor"')
    expect(html).toContain('href="/doctor?tab=answered"')
  })

  test('only the open tab is marked as the current page', () => {
    const onNew = render('new')
    expect(onNew.match(/aria-current="page"/g)).toHaveLength(1)
    expect(onNew).toMatch(/aria-current="page"[^>]*>New/)
    expect(render('answered')).toMatch(/aria-current="page"[^>]*>Answered/)
  })

  test('the group is named for screen readers', () => {
    expect(render('new')).toContain('aria-label="Shared with you"')
  })
})

describe("the doctor's note as the patient sees it", () => {
  const review = { body: 'Please come on Sunday.', updatedAt: '2026-12-08T06:00:00Z', older: false, doctorName: 'N H Shadhin' }

  test('names the doctor and says BiLuna did not write it (English)', () => {
    const t = text(renderToStaticMarkup(createElement(DoctorReply, { review, lang: 'en', t: dictionaries.en.review })))
    expect(t).toContain('Message from N H Shadhin')
    expect(t).toContain('Please come on Sunday.')
    expect(t).toContain('Written by N H Shadhin, not by BiLuna.')
  })

  test('the same in Bangla', () => {
    const t = text(renderToStaticMarkup(createElement(DoctorReply, { review, lang: 'bn', t: dictionaries.bn.review })))
    expect(t).toContain('এটি N H Shadhin-এর লেখা, বিলুনার নয়।')
  })

  test('if the doctor can no longer be named, it still says a doctor wrote it, never a blank name', () => {
    const t = text(
      renderToStaticMarkup(createElement(DoctorReply, { review: { ...review, doctorName: '' }, lang: 'en', t: dictionaries.en.review })),
    )
    expect(t).toContain('Written by the doctor, not by BiLuna.')
    expect(t).not.toContain('Written by , not')
  })

  test('an older note keeps its warning', () => {
    const t = text(
      renderToStaticMarkup(createElement(DoctorReply, { review: { ...review, older: true }, lang: 'en', t: dictionaries.en.review })),
    )
    expect(t).toContain(dictionaries.en.review.older)
  })
})

test('the preview under the note box matches what the patient will see, in both languages', () => {
  for (const lang of ['en', 'bn'] as const) {
    const r = dictionaries[lang].review
    const label = r.byDoctor.replace('{name}', 'N H Shadhin')
    expect(r.patientSees.replace('{name}', 'N H Shadhin')).toContain(label)
  }
})

test('every new step 3 wording exists in both languages and has no leftover placeholders', () => {
  for (const lang of ['en', 'bn'] as const) {
    const d = dictionaries[lang].doctor
    for (const v of [d.tabNew, d.tabAnswered, d.noneNew, d.noneAnswered]) {
      expect(v.trim().length).toBeGreaterThan(1)
      expect(v).not.toMatch(/\{\w+\}/)
    }
  }
})

describe('the doctor–patient conversation', () => {
  // Imported here so a problem loading it shows as a failing test, not a broken file.
  const load = () => import('@/components/consult/ConversationThread').then((m) => m.ConversationThread)
  const messages = [
    { id: 1, sender: 'patient' as const, body: 'Hello doctor', at: '2026-12-09T01:00:00Z' },
    { id: 2, sender: 'doctor' as const, body: 'Please drink water.', at: '2026-12-09T01:10:00Z' },
  ]
  const base = {
    summaryId: '00000000-0000-4000-8000-0000000000a1',
    doctorId: '00000000-0000-4000-8000-0000000000d1',
    doctorName: 'Dr. Amina',
    lang: 'en' as const,
    t: dictionaries.en.thread,
    tDanger: dictionaries.en.health.danger,
    lab: true,
  }

  test('the patient sees their own words as "You" and the doctor marked "Doctor, not BiLuna"', async () => {
    const C = await load()
    const html = renderToStaticMarkup(
      createElement(C, { ...base, viewer: 'patient', otherName: 'Dr. Amina', initial: messages, canWrite: true }),
    )
    const t = text(html)
    expect(t).toContain('Messages with Dr. Amina')
    expect(t).toMatch(/Hello doctor You ·/)
    expect(t).toMatch(/Please drink water\. Dr\. Amina · Doctor, not BiLuna ·/)
    expect(html).toContain('<textarea')
    expect(t).not.toContain('The patient sees your messages')
  })

  test('the doctor sees the patient by name, their own messages as "You", and how the patient will see them', async () => {
    const C = await load()
    const t = text(
      renderToStaticMarkup(createElement(C, { ...base, viewer: 'doctor', otherName: 'Test Patient', initial: messages, canWrite: true })),
    )
    expect(t).toContain('Messages with Test Patient')
    expect(t).toMatch(/Hello doctor Test Patient ·/)
    expect(t).toMatch(/Please drink water\. You · Doctor, not BiLuna ·/)
    expect(t).toContain('The patient sees your messages marked "Dr. Amina · Doctor, not BiLuna".')
  })

  test('after sharing stops, the patient can read but not write, and is told why', async () => {
    const C = await load()
    const html = renderToStaticMarkup(
      createElement(C, { ...base, viewer: 'patient', otherName: 'Dr. Amina', initial: messages, canWrite: false }),
    )
    expect(html).not.toContain('<textarea')
    expect(text(html)).toContain('Sharing stopped. Dr. Amina can no longer see or write here.')
    expect(text(html)).toContain('Hello doctor')
  })

  test('a danger phrase in the patient message shows the 999 card at once, for the patient', async () => {
    const C = await load()
    const danger = [{ id: 5, sender: 'patient' as const, body: 'I have severe chest pain', at: '2026-12-09T02:00:00Z' }]
    const forPatient = text(
      renderToStaticMarkup(createElement(C, { ...base, viewer: 'patient', otherName: 'Dr. Amina', initial: danger, canWrite: true })),
    )
    expect(forPatient).toContain('999')
    const forDoctor = text(
      renderToStaticMarkup(createElement(C, { ...base, viewer: 'doctor', otherName: 'Test Patient', initial: danger, canWrite: true })),
    )
    expect(forDoctor).not.toContain('999')
  })

  test('an empty conversation says who can write first, in both languages', async () => {
    const C = await load()
    expect(
      text(renderToStaticMarkup(createElement(C, { ...base, viewer: 'patient', otherName: 'Dr. Amina', initial: [], canWrite: true }))),
    ).toContain('No messages yet. You can write first.')
    expect(
      text(
        renderToStaticMarkup(
          createElement(C, {
            ...base,
            viewer: 'doctor',
            otherName: 'রোগী',
            initial: [],
            canWrite: true,
            lang: 'bn',
            t: dictionaries.bn.thread,
          }),
        ),
      ),
    ).toContain('রোগী এখনো কিছু লেখেননি।')
  })
})

describe('"Based on" under an answer: cards a doctor has checked', () => {
  const load = () => import('@/components/health/SourceList').then((m) => m.SourceList)
  const h = dictionaries.en.health
  const props = {
    lang: 'en' as const,
    title: h.sources,
    note: h.sourcesNote,
    doctorText: h.sourcesDoctor,
    noteSome: h.sourcesNoteSome,
    noteAll: h.sourcesNoteAll,
  }

  test('no card checked: the old "not yet checked by a doctor" note, no 🩺 line', async () => {
    const S = await load()
    const t = text(renderToStaticMarkup(createElement(S, { ...props, ids: ['dengue', 'fever'] })))
    expect(t).toContain('Not yet checked by a doctor.')
    expect(t).not.toContain('🩺')
  })

  test('some checked: 🩺 line names the doctor for those topics, and the note says the others are not yet', async () => {
    const S = await load()
    const t = text(
      renderToStaticMarkup(createElement(S, { ...props, ids: ['dengue', 'fever'], doctorChecks: { dengue: { doctorName: 'Dr. Amina' } } })),
    )
    expect(t).toContain('🩺 Checked by a doctor: Dengue (Dr. Amina)')
    expect(t).not.toContain('Fever (')
    expect(t).toContain('the others not yet')
  })

  test('all checked: the note says so', async () => {
    const S = await load()
    const t = text(
      renderToStaticMarkup(
        createElement(S, {
          ...props,
          ids: ['dengue', 'fever'],
          doctorChecks: { dengue: { doctorName: 'Dr. Amina' }, fever: { doctorName: 'Dr. Babul' } },
        }),
      ),
    )
    expect(t).toContain('and checked by a doctor.')
    expect(t).not.toContain('Not yet checked')
  })
})
