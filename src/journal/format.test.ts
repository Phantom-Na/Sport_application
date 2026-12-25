import { fmtDayParts, percentOf } from './format'

test("date du jour en deux parties, avec l'année", () => {
  expect(fmtDayParts('2026-12-04')).toEqual({ weekday: 'vendredi', date: '4 décembre 2026' })
  expect(fmtDayParts('2026-12-04', new Date(2026, 0, 1))).toEqual({ weekday: 'vendredi', date: '4 décembre' })
  expect(fmtDayParts('2026-12-04', new Date(2027, 0, 1))).toEqual({ weekday: 'vendredi', date: '4 décembre 2026' })
})

test('pourcentage arrondi de la cible, 0 sans cible', () => {
  expect(percentOf(2140, 3050)).toBe(70)
  expect(percentOf(128, 150)).toBe(85)
  expect(percentOf(3300, 3000)).toBe(110)
  expect(percentOf(50, 0)).toBe(0)
})
