import { footballFacts, footballNote, footballTitle, footballWeek, footballWeekText, nextRankText, resultText, scoreText } from './format'
import { match, training } from './testFootball'

const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')

test('score et résultat, « nous » toujours devant', () => {
  const at = (us: number, them: number) => match(8, us, them).match!
  expect(scoreText(at(3, 1))).toBe('3\u00a0–\u00a01')
  expect([at(3, 1), at(2, 2), at(0, 4)].map((m) => plain(resultText(m)))).toEqual(['gagné 3 – 1', 'nul 2 – 2', 'perdu 0 – 4'])
  expect([match(8, 3, 1), training(8)].map((f) => plain(footballTitle(f)))).toEqual(['Gagné 3 – 1', 'Entraînement'])
})

test('temps de jeu, buts et passes, sans les zéros', () => {
  const facts = [match(8, 3, 1, 1, 1), match(8, 3, 1, 2), match(8, 4, 1, 0, 3), match(8, 0, 1), training(8)].map((f) => plain(footballFacts(f)))
  expect(facts).toEqual(['90 min · 1 but, 1 passe', '90 min · 2 buts', '90 min · 3 passes', '90 min', '75 min'])
})

test('dans le Journal, sous le temps de jeu : le résultat, ses buts et ses passes', () => {
  expect([match(8, 3, 1, 1, 1), match(8, 0, 1), training(8)].map((f) => plain(footballNote(f)))).toEqual(['Gagné 3 – 1 · 1 but, 1 passe', 'Perdu 0 – 1', 'Entraînement'])
})

test('la semaine : jours joués, objectif et bonus', () => {
  const week = (days: number, goal: number) => footballWeek(days, goal)
  expect(week(1, 2)).toEqual({ done: '1\u00a0séance', goal: 2, unit: 'séances', percent: 50 })
  expect(week(0, 1)).toEqual({ done: '0\u00a0séance', goal: 1, unit: 'séance', percent: 0 })
  expect(plain(footballWeekText(1, 2, false))).toBe('Match ou entraînement : encore 1 pour ton objectif (+100 XP)')
  expect(plain(footballWeekText(2, 2, true))).toBe('Bonus de la semaine gagné (+100 XP)')
  // Objectif baissé après coup.
  expect(plain(footballWeekText(2, 1, false))).toBe('Le bonus de la semaine (+100 XP) viendra avec ta prochaine séance')
})

test('le prochain palier est celui du football, pas celui des autres sports', () => {
  expect([0, 199, 250, 2240, 21_999, 22_000].map((xp) => plain(nextRankText(xp)))).toEqual([
    '0 XP · prochain à 200', '199 XP · prochain à 200', '250 XP · prochain à 500', '2 240 XP · prochain à 2 600', '21 999 XP · prochain à 22 000', '22 000 XP · échelon maximal',
  ])
})
