import { fmtDayFull, fmtDayTitle, percentOf } from './format'

test('titre du jour relatif à aujourd’hui', () => {
  expect(fmtDayTitle('2026-12-03', '2026-12-03')).toBe("Aujourd'hui")
  expect(fmtDayTitle('2026-12-02', '2026-12-03')).toBe('Hier')
  expect(fmtDayTitle('2026-12-04', '2026-12-03')).toBe('Demain')
  expect(fmtDayTitle('2026-11-28', '2026-12-03')).toBe('Il y a 5 jours')
  expect(fmtDayTitle('2026-12-06', '2026-12-03')).toBe('Dans 3 jours')
})

test('date complète en toutes lettres', () => {
  expect(fmtDayFull('2026-12-03')).toBe('jeudi 3 décembre')
})

test('pourcentage arrondi de la cible, 0 sans cible', () => {
  expect(percentOf(2140, 3050)).toBe(70)
  expect(percentOf(128, 150)).toBe(85)
  expect(percentOf(3300, 3000)).toBe(110)
  expect(percentOf(50, 0)).toBe(0)
})
