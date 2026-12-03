import { toLocalDateKey } from './dates'

test('jour local même à 23 h 30', () => expect(toLocalDateKey(new Date(2026, 11, 3, 23, 30))).toBe('2026-12-03'))
test('jour local juste après minuit', () => expect(toLocalDateKey(new Date(2026, 11, 4, 0, 10))).toBe('2026-12-04'))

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
