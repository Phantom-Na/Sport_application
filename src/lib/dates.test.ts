import { toLocalDateKey, weekStartKey } from './dates'

// Le fuseau compte : en UTC, toISOString() donnerait le bon jour et ces tests ne prouveraient rien.
// Paris (UTC+1) piège le cas « juste après minuit », Los Angeles (UTC−8) le cas « 23 h 30 ».
describe.each(['Europe/Paris', 'America/Los_Angeles'])('fuseau %s', (zone) => {
  const previous = process.env.TZ
  beforeAll(() => {
    process.env.TZ = zone
  })
  afterAll(() => {
    process.env.TZ = previous
  })
  test('le fuseau est bien appliqué', () => expect(new Date(2026, 11, 3, 12).getTimezoneOffset()).not.toBe(0))
  test('jour local même à 23 h 30', () => expect(toLocalDateKey(new Date(2026, 11, 3, 23, 30))).toBe('2026-12-03'))
  test('jour local juste après minuit', () => expect(toLocalDateKey(new Date(2026, 11, 4, 0, 10))).toBe('2026-12-04'))
})

test.each([
  ['2001-06-15', 25],
  ['2001-12-03', 25],
  ['2001-12-04', 24],
])('âge au 3 déc. 2026 (%s)', async (b, a) => {
  const { ageFromBirthDate } = await import('./dates')
  expect(ageFromBirthDate(b, new Date(2026, 11, 3))).toBe(a)
})

test('addDays passe les mois', async () => {
  const { addDays } = await import('./dates')
  expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
  expect(addDays('2026-12-01', -1)).toBe('2026-11-30')
})
test('nowTimeHHMM', async () => {
  const { nowTimeHHMM } = await import('./dates')
  expect(nowTimeHHMM(new Date(2026, 11, 3, 7, 5))).toBe('07:05')
})

test.each([
  ['2026-12-03', '2026-11-30'],
  ['2026-11-30', '2026-11-30'],
  ['2026-12-06', '2026-11-30'],
  ['2027-01-01', '2026-12-28'],
])('weekStartKey(%s)', (d, m) => expect(weekStartKey(d)).toBe(m))
