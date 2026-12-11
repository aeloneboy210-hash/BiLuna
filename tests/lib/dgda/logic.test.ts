import type { Medicine } from '@/lib/medicine/logic'
import {
  alertBatches,
  alertMatches,
  alertNameKeys,
  batchListed,
  dgdaKey,
  parseAlertIds,
  parseAlertPage,
  parseRegisterPage,
  plain,
  registerStatus,
  strengthMatches,
  uniqueAlerts,
  uniqueRows,
  type Alert,
  type RegisterRow,
} from '@/lib/dgda/logic'
import { officialBn, officialEn } from '@/lib/i18n/official-dict'

const row = (over: Partial<RegisterRow>): RegisterRow => ({ tradeName: 'Napa', generic: 'Paracetamol 500 mg', form: 'Tablet', company: 'Beximco', dar: '006-0137-022', exact: true, ...over })
const med = (over: Partial<Medicine>): Medicine => ({
  id: 'm1',
  name: 'Omezole',
  ingredient: 'Omeprazole',
  strength: '20 mg',
  instructions: '',
  times: ['08:00'],
  unitsPerDose: 1,
  quantity: null,
  quantityAt: null,
  prescribedBy: '',
  startedOn: '2026-12-01',
  stoppedOn: null,
  ...over,
})
const alert = (over: Partial<Alert>): Alert => ({
  id: 1,
  product: 'Cap. Omezole',
  generic: 'Omeprazole BP 20mg',
  manufacturer: 'X',
  batches: '25242, 25376',
  source: 'DGDA',
  riskClass: 'Class II',
  alertType: 'Recall',
  issuedOn: '2026-01-21',
  status: 'Closed',
  reason: 'Substandard',
  action: null,
  url: 'https://mpcas.dgdagov.info/alerts/view/1',
  ...over,
})

// The real page shapes from DGDA's public alerts site (11 Dec 2026), shortened.
const VIEW = `<div class="section-band">Product information</div> <div class="data-grid"> <div><span class="data-label">Product name:</span> <span class="data-value">Ciproquin 500</span></div> <div><span class="data-label">Generic name:</span> <span class="data-value">Ciprofloxacin Hydrochloride Monohydrate USP</span></div> <div><span class="data-label">Manufacturer:</span> <span class="data-value">Marksman Pharmaceuticals Ltd</span></div> <div><span class="data-label">Batch / lot no.:</span> <span class="data-value">01G, 01E</span></div> <div><span class="data-label">Country of origin:</span> <span class="data-value">Bangladesh</span></div> </div> <div class="data-grid"> <div><span class="data-label">Alert type:</span> <span class="data-value">Recall</span></div> <div><span class="data-label">Risk classification:</span> <span class="data-value">Class II</span></div> <div><span class="data-label">Source authority:</span> <span class="data-value">DGDA</span></div> <div><span class="data-label">Date issued:</span> <span class="data-value">24-05-2026</span></div> <div><span class="data-label">Status:</span> <span class="data-value">Closed</span></div> </div> <div><span class="data-label">Reason / description:</span> <span class="data-value">Substandard</span></div> <div><span class="data-label">Action required:</span> <span class="data-value">The company has been instructed to withdraw the concerned product&#039;s batches.</span></div>`
const SPAM = `<span class="data-label">Product name:</span> <span class="data-value">Margarito</span> <span class="data-label">Source authority:</span> <span class="data-value">DGDA</span> <span class="data-label">Date issued:</span> <span class="data-value">—</span>`
const LIST = `<tr class="clickable dp-row" data-url="https://mpcas.dgdagov.info/alerts/view/24"></tr><tr data-url="https://mpcas.dgdagov.info/alerts/view/25"></tr><tr data-url="https://mpcas.dgdagov.info/alerts/view/25"></tr>`

describe('the DGDA register copy', () => {
  it('compares names the same way as the database', () => {
    expect(dgdaKey('Amphon -B 50 MG')).toBe('amphonb50mg')
    expect(dgdaKey(null)).toBe('')
  })

  it('matches the strength numbers', () => {
    expect(strengthMatches('Paracetamol 500 mg', '500 mg')).toBe(true)
    expect(strengthMatches('Caffeine + Paracetamol 65 mg + 500 mg', '500/65 mg')).toBe(true)
    expect(strengthMatches('Paracetamol 120 mg/5 ml', '500 mg')).toBe(false)
    expect(strengthMatches(null, '500 mg')).toBe(false)
  })

  it('found: picks the product with the same strength, and counts the others', () => {
    const rows = [row({ generic: 'Paracetamol 120 mg/5 ml', form: 'Syrup' }), row({}), row({})]
    const s = registerStatus('Napa', '500 mg', rows)
    expect(s.kind === 'found' && s.strengthMatched && s.best.form).toBe('Tablet')
    expect(s.kind === 'found' && s.others).toBe(1)
    const other = registerStatus('Napa', '1000 mg', rows)
    expect(other.kind === 'found' && other.strengthMatched).toBe(false)
  })

  it('prefers the product with exactly the same strength and ingredient', () => {
    const rows = [row({ generic: 'Caffeine + Paracetamol 65 mg + 500 mg' }), row({ generic: 'Paracetamol 500 mg' })]
    const s = registerStatus('Napa', '500 mg', rows, 'Paracetamol')
    expect(s.kind === 'found' && s.best.generic).toBe('Paracetamol 500 mg')
    const plus = registerStatus('Napa', '500/65 mg', rows, 'Paracetamol + Caffeine')
    expect(plus.kind === 'found' && plus.best.generic).toBe('Caffeine + Paracetamol 65 mg + 500 mg')
  })

  it('similar, not found, and too short', () => {
    expect(registerStatus('Napa Ex', '', [row({ tradeName: 'Napa Extend', exact: false })])).toEqual({ kind: 'similar', names: ['Napa Extend'] })
    expect(registerStatus('Xyzzyq', '', [])).toEqual({ kind: 'notFound' })
    expect(registerStatus('Ab', '', [])).toEqual({ kind: 'skip' })
  })

  it('shows a product made at two factories once', () => {
    expect(uniqueRows([row({ company: 'Square, Pabna' }), row({ company: 'Square, Gazipur' })])).toHaveLength(1)
  })

  it('reads a terminology server page, leaving out retired products', () => {
    const rows = parseRegisterPage([
      { id: '341-0160-020--tericin', retired: false, extras: { trade_name: 'Tericin', dar_number: '341-0160-020', generic_content_raw: 'Amphotericin B  50 mg/vial', dosage_form: 'Injection', company: 'Beacon', dar_quality_flag: '' } },
      { id: 'old', retired: true, extras: { trade_name: 'Old' } },
      { id: 'blank', extras: { trade_name: '  ' } },
    ])
    expect(rows).toEqual([{ id: '341-0160-020--tericin', dar: '341-0160-020', trade: 'Tericin', generic: 'Amphotericin B 50 mg/vial', form: 'Injection', company: 'Beacon', flag: null }])
    expect(parseRegisterPage({ error: 1 })).toEqual([])
  })
})

describe('recalls and safety alerts', () => {
  it('reads alert ids and an alert page', () => {
    expect(parseAlertIds(LIST)).toEqual([24, 25])
    expect(parseAlertPage(VIEW, 25)).toEqual({
      id: 25,
      product: 'Ciproquin 500',
      generic: 'Ciprofloxacin Hydrochloride Monohydrate USP',
      manufacturer: 'Marksman Pharmaceuticals Ltd',
      batches: '01G, 01E',
      source: 'DGDA',
      riskClass: 'Class II',
      alertType: 'Recall',
      issuedOn: '2026-05-24',
      status: 'Closed',
      reason: 'Substandard',
      action: "The company has been instructed to withdraw the concerned product's batches.",
      url: 'https://mpcas.dgdagov.info/alerts/view/25',
    })
  })

  it('leaves out undated entries (DGDA\'s list carries a few spam ones)', () => {
    expect(parseAlertPage(SPAM, 11)).toBeNull()
  })

  it('turns HTML into plain text', () => {
    expect(plain('<b>A &amp; B</b>  &quot;x&quot;')).toBe('A & B "x"')
    expect(plain('—')).toBeNull()
  })

  it('finds the names in an alert without the form and strength', () => {
    expect(alertNameKeys('Tab.Verizith 500 mg')).toEqual(['verizith'])
    expect(alertNameKeys('Cap. Omezole')).toEqual(['omezole'])
    expect(alertNameKeys('COLDRIF, Respifresh TR, ReLife')).toEqual(['coldrif', 'respifreshtr', 'relife'])
    expect(alertNameKeys('Petamol Extra')).toEqual(['petamolextra'])
    expect(alertNameKeys('OXYCONTIN 80 mg')).toEqual(['oxycontin'])
  })

  it('matches a current medicine by brand name only', () => {
    const alerts = [alert({}), alert({ product: 'Tab. Paracal-D', generic: 'Calcium and Vitamin-D3' })]
    expect(alertMatches([med({})], alerts, '2026-12-11').map((m) => m.alert.product)).toEqual(['Cap. Omezole'])
    expect(alertMatches([med({ name: 'Seclo' })], alerts, '2026-12-11')).toEqual([])
    expect(alertMatches([med({ stoppedOn: '2026-12-05' })], alerts, '2026-12-11')).toEqual([])
    expect(alertMatches([med({ name: 'Paracal D' })], alerts, '2026-12-11')).toHaveLength(1)
  })

  it('checks the batch on a pack', () => {
    expect(alertBatches('SR-13,. LSL25160, R01GL2523')).toEqual(['SR-13', 'LSL25160', 'R01GL2523'])
    expect(batchListed(' 25242 ', alert({}))).toBe(true)
    expect(batchListed('25243', alert({}))).toBe(false)
  })

  it('shows the same alert entered twice once', () => {
    expect(uniqueAlerts([alert({ id: 1 }), alert({ id: 2 }), alert({ id: 3, batches: '1' })])).toHaveLength(2)
  })
})

describe('words', () => {
  const keys = (o: object, prefix = ''): string[] =>
    Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]))
  it('every English line has a Bangla line', () => {
    expect(keys(officialBn).sort()).toEqual(keys(officialEn).sort())
  })
  it('never says genuine or verified', () => {
    // The one line that says a pack is NOT proven genuine is left out of the search.
    const all = JSON.stringify({ ...officialEn, register: { ...officialEn.register, meaning: '' } }).toLowerCase()
    expect(all).not.toMatch(/\bverified\b|\bis genuine\b|\bauthentic\b/)
    expect(officialEn.register.meaning).toMatch(/does not prove/)
  })
})
