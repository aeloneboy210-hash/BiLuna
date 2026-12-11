import { directionsUrl, distanceM, formatDistance, parsePharmacies, pharmacyQuery } from '@/lib/medicine/pharmacies'

const HERE = { lat: 23.8103, lon: 90.4125 } // Dhaka

test('the map query asks for pharmacies around a point, radius kept sensible', () => {
  const q = pharmacyQuery(HERE.lat, HERE.lon, 2000)
  expect(q).toContain('["amenity"="pharmacy"](around:2000,23.81030,90.41250)')
  expect(pharmacyQuery(HERE.lat, HERE.lon, 50)).toContain('around:200,')
  expect(pharmacyQuery(HERE.lat, HERE.lon, 99999)).toContain('around:10000,')
})

test('distance', () => {
  expect(distanceM(23.8103, 90.4125, 23.8103, 90.4125)).toBe(0)
  const d = distanceM(23.8103, 90.4125, 23.8193, 90.4125) // about 1 km north
  expect(d).toBeGreaterThan(990)
  expect(d).toBeLessThan(1010)
})

test('reading the map answer: nearest first, names by language, ways use their centre, bad entries dropped', () => {
  const json = {
    elements: [
      { type: 'node', id: 1, lat: 23.8193, lon: 90.4125, tags: { amenity: 'pharmacy', name: 'Far Pharmacy', phone: '+880 1700-000000' } },
      { type: 'way', id: 2, center: { lat: 23.8113, lon: 90.4125 }, tags: { name: 'লাজ ফার্মা', 'name:en': 'Lazz Pharma', opening_hours: '24/7', 'addr:street': 'Mirpur Road' } },
      { type: 'node', id: 3, tags: { name: 'No position' } },
      { type: 'node', id: 4, lat: 23.8105, lon: 90.4125, tags: {} },
      'junk',
    ],
  }
  const en = parsePharmacies(json, HERE.lat, HERE.lon, 'en')
  expect(en.map((p) => p.name)).toEqual(['', 'Lazz Pharma', 'Far Pharmacy'])
  expect(en[1]).toMatchObject({ allDay: true, hours: '24/7', address: 'Mirpur Road' })
  expect(en[2].phone).toBe('+880 1700-000000')
  expect(parsePharmacies(json, HERE.lat, HERE.lon, 'bn')[1].name).toBe('লাজ ফার্মা')
  expect(parsePharmacies(null, 0, 0, 'en')).toEqual([])
})

test('directions link has only the pharmacy position', () => {
  expect(directionsUrl({ lat: 23.81, lon: 90.41 })).toBe('https://www.google.com/maps/dir/?api=1&destination=23.81,90.41')
})

test('distance in words', () => {
  expect(formatDistance(347, 'en')).toBe('350 m')
  expect(formatDistance(1420, 'en')).toBe('1.4 km')
  expect(formatDistance(1420, 'bn')).toBe('১.৪ কি.মি.')
})

vi.mock('server-only', () => ({}))
test('only positions in and around Bangladesh are searched, rounded to about 100 m', async () => {
  const { cleanPosition } = await import('@/lib/medicine/pharmacies-server')
  expect(cleanPosition(23.746123, 90.374234)).toEqual({ lat: 23.746, lon: 90.374 })
  expect(cleanPosition(51.5, -0.12)).toBe(null)
  expect(cleanPosition('23', 90)).toBe(null)
  expect(cleanPosition(Number.NaN, 90)).toBe(null)
})
