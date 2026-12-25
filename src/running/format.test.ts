import { NBSP } from '../lib/text'
import { bonusLine, formatDuration, formatKm, formatPace, formatRecord, goalLine, runDay } from './format'

test.each([
  [8000, '8 km'],
  [5200, '5,2 km'],
  [13250, '13,25 km'],
  [500, '0,5 km'],
])('formatKm(%i)', (m, text) => expect(formatKm(m)).toBe(text.replace(' ', NBSP)))

test.each([
  [2592, '43:12'],
  [65, '1:05'],
  [3920, '1:05:20'],
  [36000, '10:00:00'],
])('formatDuration(%i)', (s, text) => expect(formatDuration(s)).toBe(text))

test('allure', () => {
  expect(formatPace({ meters: 8000, seconds: 2592 })).toBe(`5:24${NBSP}/km`)
  expect(formatPace({ meters: 3000, seconds: 1079 })).toBe(`6:00${NBSP}/km`)
})

test.each([
  ['2026-12-24', 'Aujourd’hui'],
  ['2026-12-23', 'Hier'],
  ['2026-12-22', 'Mardi 22 déc.'],
  ['2025-12-01', 'Lundi 1er déc. 2025'],
])('runDay(%s)', (date, text) => expect(runDay(date, '2026-12-24')).toBe(text))

test('records', () => {
  expect(formatRecord('5km', 1620)).toBe('27:00')
  expect(formatRecord('distance', 10000)).toBe(`10${NBSP}km`)
})

test('ligne du bonus', () => {
  const plain = (s: string) => s.replace(/\u00a0/g, ' ')
  expect(plain(bonusLine(13200, 15, false))).toBe('Encore 1,8 km pour le bonus de la semaine (+100 XP)')
  expect(plain(bonusLine(15000, 15, true))).toBe('Bonus de la semaine gagné (+100 XP)')
  // En natation : des mètres sous un kilomètre, et des mètres impairs qui s'accordent avec ce qui est fait.
  expect(plain(bonusLine(3305, 4, false, { next: 'séance', format: (m) => `${m} m` }))).toBe('Encore 700 m pour le bonus de la semaine (+100 XP)')
  // Objectif baissé après coup, sous ce qui est fait ou pile dessus : la prochaine sortie déclenchera le bonus.
  expect(plain(bonusLine(15000, 15, false))).toBe('Le bonus de la semaine (+100 XP) viendra avec ta prochaine course')
  expect(plain(bonusLine(4000, 3, false, { next: 'séance' }))).toBe('Le bonus de la semaine (+100 XP) viendra avec ta prochaine séance')
  expect(plain(bonusLine(15000, 12, false))).toBe('Le bonus de la semaine (+100 XP) viendra avec ta prochaine course')
})

test('ce qui manque pour l’objectif, sans parler d’XP', () => {
  expect(goalLine(61_500, 80)).toBe(`Encore 18,5${NBSP}km pour ton objectif`)
  expect(goalLine(80_000, 80)).toBe('Objectif de la semaine atteint')
})
