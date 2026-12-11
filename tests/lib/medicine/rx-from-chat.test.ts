import { readsPrescription } from '@/lib/medicine/prescription'

test('the reminders button shows only under a reply that read medicines off a prescription', () => {
  expect(readsPrescription('This is a prescription.\n✅ Napa 500 mg: one in the morning, one at night\n⚠️ Seclo or Secto?')).toBe(true)
  expect(readsPrescription('1. ❓ Line 4: unclear')).toBe(true)
  expect(readsPrescription('This is a lab report.\n- Haemoglobin: 11 g/dL, below the range')).toBe(false)
  expect(readsPrescription('Fever can have many causes. ✅ Drink water.')).toBe(false)
})
