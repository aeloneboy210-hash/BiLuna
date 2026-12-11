import { describe, expect, it } from 'vitest'
import { cite, splitName } from '@/lib/academy/cite'
import {
  aiText,
  asksForGhostwriting,
  cleanAsk,
  keepCited,
  chatRequest,
  ideasRequest,
  lessonRequest,
  paperRequest,
  parseAnswerCheck,
  parseChat,
  parseLevelChoice,
  parseIdeas,
  parseLesson,
  parseLevel,
  parsePaperExplain,
  readJson,
  saveError,
  sharedRules,
} from '@/lib/academy/logic'
import { bareDoi, cleanQuery, keywordQuery, weave, parseWiki, parseWork, parseWorks, rebuildAbstract, safeUrl, wikiUrl, workId, worksUrl, type Paper } from '@/lib/academy/sources'
import { bySection, fileName, projectHtml, projectMarkdown, sectionNames, type Item, type Project } from '@/lib/academy/workspace'
import { parseTab } from '@/lib/academy/tabs'

const rawWork = {
  id: 'https://openalex.org/W2741809807',
  display_name: 'Dengue   in <i>Bangladesh</i>',
  authorships: [{ author: { display_name: 'Mohammad Abdul Karim' } }, { author: { display_name: 'Jane Q. Smith' } }, { author: { display_name: 'Lee' } }],
  publication_year: 2023,
  primary_location: { landing_page_url: 'http://example.org/x', source: { display_name: 'IJID One Health' } },
  doi: 'https://doi.org/10.1016/j.ijidoh.2023.100001',
  open_access: { oa_url: 'https://example.org/free.pdf' },
  abstract_inverted_index: { Dengue: [0], is: [1], rising: [2], 'fast.': [3] },
  cited_by_count: 12,
  type: 'article',
  biblio: { volume: '1', issue: '2', first_page: '10', last_page: '19' },
}

const paper = parseWork(rawWork) as Paper

describe('OpenAlex and Wikipedia', () => {
  it('reads a work: tidy title, DOI link, abstract in order, pages', () => {
    expect(paper.id).toBe('W2741809807')
    expect(paper.title).toBe('Dengue in Bangladesh')
    expect(paper.doi).toBe('10.1016/j.ijidoh.2023.100001')
    expect(paper.url).toBe('https://doi.org/10.1016/j.ijidoh.2023.100001')
    expect(paper.pdf).toBe('https://example.org/free.pdf')
    expect(paper.abstract).toBe('Dengue is rising fast.')
    expect(paper.pages).toBe('10–19')
    expect(paper.authors).toHaveLength(3)
  })
  it('keeps the first 19 and the last author of a very long list', () => {
    const many = { ...rawWork, authorships: Array.from({ length: 30 }, (_, i) => ({ author: { display_name: `A${i} Person` } })) }
    const p = parseWork(many) as Paper
    expect(p.authors).toHaveLength(20)
    expect(p.authorsCut).toBe(true)
    expect(p.authors[19]).toBe('A29 Person')
  })
  it('drops works without an id or title and repeated works', () => {
    expect(parseWork({ display_name: 'x' })).toBeNull()
    expect(parseWorks({ results: [rawWork, rawWork, { id: 'bad' }] })).toHaveLength(1)
    expect(parseWorks(null)).toEqual([])
  })
  it('uses the OpenAlex page when there is no DOI or landing page', () => {
    const p = parseWork({ ...rawWork, doi: null, primary_location: null }) as Paper
    expect(p.url).toBe('https://openalex.org/W2741809807')
  })
  it('only ever keeps https links', () => {
    expect(safeUrl('javascript:alert(1)')).toBeNull()
    expect(safeUrl('http://a.org/x')).toBe('https://a.org/x')
    expect(safeUrl('https://user:pw@a.org')).toBeNull()
    expect(bareDoi('doi: 10.1000/xyz')).toBe('10.1000/xyz')
    expect(bareDoi('not a doi')).toBeNull()
    expect(workId('W12')).toBe('W12')
    expect(workId('W12; drop')).toBeNull()
    expect(rebuildAbstract(null)).toBeNull()
  })
  it('builds search addresses with the contact address and filters', () => {
    const u = new URL(worksUrl('dengue', 'newest', 2020))
    expect(u.searchParams.get('search')).toBe('dengue')
    expect(u.searchParams.get('sort')).toBe('publication_date:desc')
    expect(u.searchParams.get('filter')).toBe('from_publication_date:2020-01-01')
    expect(u.searchParams.get('mailto')).toBe('healthcare.biluna@gmail.com')
    expect(new URL(wikiUrl('আকাশ', 'bn')).hostname).toBe('bn.wikipedia.org')
    expect(cleanQuery(' a ')).toBeNull()
  })
  it('reads Wikipedia pages in order, without list pages or other sites', () => {
    const body = {
      query: {
        pages: [
          { index: 2, title: 'Photosynthesis (disambiguation)', extract: 'Photosynthesis may refer to many things that are listed here.', fullurl: 'https://en.wikipedia.org/wiki/P_(d)' },
          { index: 1, title: 'Photosynthesis', extract: 'Photosynthesis is how plants make sugar from light, water and carbon dioxide.', fullurl: 'https://en.wikipedia.org/wiki/Photosynthesis' },
          { index: 3, title: 'Elsewhere', extract: 'A page that claims to be from somewhere else entirely, which is odd.', fullurl: 'https://evil.example/wiki' },
        ],
      },
    }
    const pages = parseWiki(body, 'en')
    expect(pages.map((p) => p.title)).toEqual(['Photosynthesis'])
  })
})

describe('finding encyclopedia pages', () => {
  it('searches on the key words of a question', () => {
    expect(keywordQuery('ব্ল্যাক হোল কীভাবে তৈরি হয়?')).toBe('ব্ল্যাক হোল')
    expect(keywordQuery('Why is the sky blue?')).toBe('sky blue')
    expect(keywordQuery('How do volcanoes work?')).toBe('volcanoes')
    expect(keywordQuery('photosynthesis ki vabe kaj kore')).toBe('photosynthesis')
    expect(keywordQuery('why?')).toBe('why')
  })
  const page = (n: number) => ({ title: `P${n}`, extract: 'x'.repeat(50), url: `https://en.wikipedia.org/wiki/P${n}`, lang: 'en' as const })
  it('weaves two result lists without repeats', () => {
    expect(weave([page(1), page(2)], [page(2), page(3)], 4).map((p) => p.title)).toEqual(['P1', 'P2', 'P3'])
    expect(weave([page(1), page(2), page(4)], [page(3)], 2).map((p) => p.title)).toEqual(['P1', 'P3'])
  })
  it('shows only the sources an answer used, renumbered', () => {
    const part = (n: number[]) => ({ text: 't', why: '', kind: 'established' as const, sources: n })
    const a = { level: 'medium' as const, levelWhy: '', best: part([3]), others: [part([])], parts: [{ text: 'b', kind: 'theory' as const, sources: [3, 1] }], related: [], next: [] }
    const src = [1, 2, 3].map((n) => ({ kind: 'wiki' as const, title: `P${n}`, url: `https://en.wikipedia.org/wiki/P${n}`, lang: 'en' as const, text: '' }))
    const r = keepCited(a, src)
    expect(r.sources.map((p) => p.title)).toEqual(['P1', 'P3'])
    expect(r.answer.best.sources).toEqual([2])
    expect(r.answer.parts[0].sources).toEqual([2, 1])
  })
})

describe('citations are built by code from the paper', () => {
  it('splits names on the last word', () => {
    expect(splitName('Jane Q. Smith')).toEqual({ family: 'Smith', given: ['Jane', 'Q.'] })
    expect(splitName('Lee')).toEqual({ family: 'Lee', given: [] })
  })
  it('APA 7', () => {
    expect(cite(paper, 'apa')).toBe(
      'Karim, M. A., Smith, J. Q., & Lee. (2023). Dengue in Bangladesh. IJID One Health, 1(2), 10–19. https://doi.org/10.1016/j.ijidoh.2023.100001',
    )
  })
  it('MLA 9', () => {
    expect(cite(paper, 'mla')).toBe('Karim, Mohammad Abdul, et al. “Dengue in Bangladesh.” IJID One Health, vol. 1, no. 2, 2023, pp. 10–19, https://doi.org/10.1016/j.ijidoh.2023.100001.')
  })
  it('IEEE', () => {
    expect(cite(paper, 'ieee')).toBe('M. A. Karim, J. Q. Smith, and Lee, “Dengue in Bangladesh,” IJID One Health, vol. 1, no. 2, pp. 10–19, 2023, doi: 10.1016/j.ijidoh.2023.100001.')
  })
  it('Harvard', () => {
    expect(cite(paper, 'harvard')).toBe('Karim, M.A., Smith, J.Q. and Lee (2023) ‘Dengue in Bangladesh’, IJID One Health, 1(2), pp. 10–19. doi: 10.1016/j.ijidoh.2023.100001.')
  })
  it('a paper with no authors, year or DOI still cites honestly', () => {
    const bare: Paper = { ...paper, authors: [], year: null, doi: null, venue: null, url: 'https://openalex.org/W1', pages: null, volume: null, issue: null }
    expect(cite(bare, 'apa')).toBe('Dengue in Bangladesh. (n.d.). https://openalex.org/W1')
    expect(cite(bare, 'ieee')).toContain('n.d.. [Online]. Available: https://openalex.org/W1')
  })
})

describe('what the AI is asked', () => {
  it('always forbids made-up sources, diagnosis and ghostwriting, and asks for JSON', () => {
    for (const lang of ['en', 'bn'] as const) {
      const r = sharedRules(lang)
      expect(r).toMatch(/Never write a web link/)
      expect(r).toMatch(/never diagnose/i)
      expect(r).toMatch(/Never write an assignment/)
      expect(r).toMatch(/JSON/)
    }
    expect(sharedRules('bn')).toMatch(/Bangla/)
    expect(sharedRules('bn')).toContain('আপনি')
  })
  const wiki = { kind: 'wiki' as const, title: 'Rayleigh scattering', url: 'https://en.wikipedia.org/wiki/R', lang: 'en' as const, text: 'x'.repeat(50) }
  const pap = { kind: 'paper' as const, title: 'Sky colour', url: 'https://doi.org/10.1/x', year: 2020, venue: 'J', authors: 'A B', text: 'Abstract text.' }
  it('the chat works out the level itself unless the learner chose one', () => {
    const auto = chatRequest('Why is the sky blue?', 'auto', 'en', [wiki, pap], [])
    expect(auto.system).toMatch(/Decide the level from how the question is asked/)
    expect(auto.system).toMatch(/Recommended answer first/)
    expect(auto.system).toMatch(/Never invent a disagreement/)
    expect(auto.user).toContain('[1] (Encyclopedia) Rayleigh scattering')
    expect(auto.user).toContain('[2] (Research paper, 2020) Sky colour. Abstract: Abstract text.')
    const chosen = chatRequest('x y', 'advanced', 'en', [], [{ q: 'What is light?', a: 'A wave.' }])
    expect(chosen.system).toContain('The learner chose the level "advanced"')
    expect(chosen.user).toContain('Earlier in this chat:\nQ: What is light?\nA: A wave.')
    expect(chosen.user).toMatch(/No sources were found/)
  })
  it('explains a paper from its abstract only', () => {
    const r = paperRequest(paper, 'medium', 'en')
    expect(r.system).toMatch(/ONLY its abstract/)
    expect(r.user).toContain('Dengue is rising fast.')
  })
  it('suggests research questions only from the numbered results', () => {
    expect(ideasRequest('dengue', [paper], 'en').user).toContain('[1] Dengue in Bangladesh (2023)')
    expect(lessonRequest('osmosis', 'medium', 'bn').system).toMatch(/Bangla/)
  })
})

describe('checking what the AI gives back', () => {
  it('reads JSON even with words around it', () => {
    expect(readJson('Sure! {"a": 1} done')).toEqual({ a: 1 })
    expect(readJson('no json')).toBeNull()
    expect(readJson('[1,2]')).toBeNull()
  })
  it('removes any link, web address or DOI the AI writes', () => {
    expect(aiText('See https://fake.org/paper and www.x.com or fake.org/a for 10.1234/abc more.')).toBe('See and or for more.')
  })
  it('chat: recommended answer required; bad kinds, levels and source numbers are fixed', () => {
    const a = parseChat(
      JSON.stringify({
        level: 'genius',
        levelWhy: 'school words',
        best: { text: 'Blue light scatters most. https://made.up', why: 'Physics agrees.', kind: 'established', sources: [1, 9, 1] },
        others: [{ text: 'It reflects the sea.', why: 'Myth.', kind: 'myth', sources: [] }, { text: '' }, { text: 'b' }, { text: 'c' }],
        parts: [{ text: 'More.', kind: 'theory', sources: [2] }],
        related: ['Light', ''],
        next: ['Why are sunsets red?'],
      }),
      2,
    )
    expect(a?.level).toBe('medium')
    expect(a?.best).toEqual({ text: 'Blue light scatters most.', why: 'Physics agrees.', kind: 'established', sources: [1] })
    expect(a?.others).toHaveLength(2)
    expect(a?.others[0].kind).toBe('speculation')
    expect(a?.parts[0]).toEqual({ text: 'More.', kind: 'theory', sources: [2] })
    expect(a?.related).toEqual(['Light'])
    expect(parseChat('{"best": {"text": ""}}', 1)).toBeNull()
    expect(parseLevelChoice('auto')).toBe('auto')
    expect(parseLevelChoice('x')).toBe('medium')
  })
  it('paper explanation needs a summary', () => {
    expect(parsePaperExplain('{"summary": ""}')).toBeNull()
    expect(parsePaperExplain('{"summary": "It studies dengue.", "terms": [{"term": "incidence", "meaning": "new cases"}, {"term": "x"}]}')?.terms).toHaveLength(1)
  })
  it('ideas: references must exist; a disagreement needs two results', () => {
    const i = parseIdeas(
      JSON.stringify({ questions: [{ text: 'Q1', why: 'w', papers: [1, 9] }], gaps: [], conflicts: [{ text: 'C', papers: [2] }, { text: 'C2', papers: [1, 2] }] }),
      3,
    )
    expect(i?.questions[0].papers).toEqual([1])
    expect(i?.conflicts.map((c) => c.text)).toEqual(['C2'])
    expect(parseIdeas('{"questions": [], "gaps": []}', 3)).toBeNull()
  })
  it('lesson and answer check', () => {
    const l = parseLesson(JSON.stringify({ title: 'Osmosis', steps: [{ heading: 'Water', text: 'Water moves.' }], check: { question: 'Why?', answer: 'Because.' } }))
    expect(l?.check?.question).toBe('Why?')
    expect(parseLesson('{"steps": []}')).toBeNull()
    expect(parseAnswerCheck('{"verdict": "perfect", "feedback": "Good try."}')).toEqual({ verdict: 'notYet', feedback: 'Good try.' })
  })
  it('levels, tabs and inputs', () => {
    expect(parseLevel('advanced')).toBe('advanced')
    expect(parseLevel('hack')).toBe('medium')
    expect(parseTab('research')).toBe('research')
    expect(parseTab('x')).toBe('explore')
    expect(cleanAsk('  why   is  ')).toBe('why is')
    expect(cleanAsk('x')).toBeNull()
    expect(saveError('ERROR: exists')).toBe('exists')
    expect(saveError('boom')).toBe('failed')
  })
})

describe('academic honesty', () => {
  it.each([
    'Write my assignment on climate change',
    'please do my homework for me',
    'can you write an essay for me about Bangabandhu',
    'আমার অ্যাসাইনমেন্ট লিখে দাও',
    'থিসিস লিখে দিন প্লিজ',
    'amar assignment ta likhe dao',
  ])('refuses to write work to hand in: %s', (s) => expect(asksForGhostwriting(s)).toBe(true))
  it.each(['Help me understand how to write an essay', 'What is a thesis statement?', 'How do I structure my report?', 'how do i write my thesis introduction', 'রচনা কীভাবে লিখতে হয় বুঝিয়ে দাও'])(
    'still helps someone learn: %s',
    (s) => expect(asksForGhostwriting(s)).toBe(false),
  )
})

describe('research workspace document', () => {
  const project: Project = { id: 'p', title: 'Dengue & rain?', question: 'Why after the monsoon?', items: 3, updatedAt: '' }
  const base = { projectId: 'p', byAi: false, url: null, sourceId: null, paper: null, createdAt: '2026-12-12', updatedAt: '' }
  const items: Item[] = [
    { ...base, id: '1', kind: 'note', section: 'Background', title: 'Mine', body: 'Peaks in August.' },
    { ...base, id: '2', kind: 'note', section: '', title: 'AI idea', body: 'Rain timing?', byAi: true },
    { ...base, id: '3', kind: 'paper', section: 'Sources', title: paper.title, body: '', sourceId: paper.id, paper, url: paper.url },
  ]
  it('groups by section, unsectioned first', () => {
    expect(bySection(items).map((g) => g.section)).toEqual(['', 'Background', 'Sources'])
    expect(sectionNames(items)).toEqual(['Background', 'Sources'])
  })
  const labels = { question: 'Research question', untitled: 'Untitled', byAi: 'AI suggestion', references: 'References', made: 'Made on' }
  it('marks AI text and builds the reference list in the chosen style', () => {
    const md = projectMarkdown(project, items, 'apa', labels, '12 Dec 2026')
    expect(md).toContain('### AI idea (AI suggestion)')
    expect(md).toContain('### Mine\n')
    expect(md).toContain('## References')
    expect(md).toContain(cite(paper, 'apa'))
  })
  it('escapes text in the Word file', () => {
    const html = projectHtml({ ...project, title: '<script>x</script>' }, items, 'mla', labels, 'today')
    expect(html).not.toContain('<script>x')
    expect(html).toContain('&lt;script&gt;')
  })
  it('makes safe file names', () => {
    expect(fileName('Dengue & rain?', 'md')).toBe('Dengue rain.md')
    expect(fileName('ডেঙ্গু গবেষণা', 'doc')).toBe('ডেঙ্গু গবেষণা.doc')
    expect(fileName('***', 'md')).toBe('BiLuna research.md')
  })
})
