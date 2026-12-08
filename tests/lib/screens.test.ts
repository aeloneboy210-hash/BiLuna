// Renders small screens to HTML and checks what a person would read. No JSX here: plain createElement.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DoctorReply } from '@/components/consult/DoctorReply'
import { DoctorTabs } from '@/components/doctor/DoctorTabs'
import { dictionaries } from '@/lib/i18n/dictionaries'

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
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
    expect(t).toContain('Note from N H Shadhin')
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
