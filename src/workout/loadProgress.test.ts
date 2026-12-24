import { expect, test } from 'vitest'
import { bestGain, exerciseProgressList, formatDelta, formatPercent, formatValue, sessionValue, spokenDelta, spokenValue } from './loadProgress'
import { kg, w } from './testWorkouts'

test('une progression par exercice et mode, du plus récemment fait au plus ancien', () => {
  const list = exerciseProgressList([
    w(1, 'terminee', [['bench', [kg(10, 10), kg(12.5, 8)]], ['plank', [{ seconds: 30, at: '' }], 'duree']]),
    w(3, 'incomplete', [['bench', [kg(15, 10)]], ['squat', [kg(40, 10)]]]),
    w(5, 'terminee', [['bench', [kg(20, 6)]], ['squat', []]]),
    w(6, 'en-cours', [['bench', [kg(30, 1)]]]),
  ])
  expect(list.map((p) => [p.exerciseId, p.mode])).toEqual([['bench', 'poids'], ['squat', 'poids'], ['plank', 'duree']])
  const bench = list[0]
  expect(bench.points.map((p) => p.value)).toEqual([12.5, 15, 20])
  expect([bench.start, bench.current, bench.delta]).toEqual([12.5, 20, 7.5])
  expect(bench.best).toMatchObject({ weight: 20, reps: 6 })
  expect(list[1].points).toHaveLength(1) // séance du 5 sans série de squat ignorée
})

test('le même exercice deux fois dans une séance fait un seul point ; le nom vient de la séance la plus récente', () => {
  const a = w(1, 'terminee', [['bench', [kg(10, 10)]], ['bench', [kg(20, 5)]]])
  const b = w(2, 'terminee', [['bench', [kg(22.5, 5)]]])
  b.exercises[0].name = 'Développé couché à la barre'
  const [bench] = exerciseProgressList([b, a])
  expect(bench.points.map((p) => p.value)).toEqual([20, 22.5])
  expect(bench.points[0].sets).toHaveLength(2)
  expect(bench.name).toBe('Développé couché à la barre')
})

test('un exercice passé de « Poids » à « Répétitions » forme deux lignes', () => {
  const list = exerciseProgressList([w(1, 'terminee', [['dips', [kg(0, 8)]]]), w(2, 'terminee', [['dips', [{ reps: 10, at: '' }], 'reps']])])
  expect(list.map((p) => p.mode)).toEqual(['reps', 'poids'])
})

test('sessionValue : poids max, répétitions max, durée max', () => {
  expect(sessionValue('poids', [kg(20, 10), kg(22.5, 3)])).toBe(22.5)
  expect(sessionValue('reps', [{ reps: 8, at: '' }, { reps: 11, at: '' }])).toBe(11)
  expect(sessionValue('duree', [{ seconds: 45, at: '' }, { seconds: 30, at: '' }])).toBe(45)
})

test('bestGain : le plus grand gain en kg, sinon en répétitions, sinon en durée ; à égalité le plus récent', () => {
  const list = exerciseProgressList([
    w(1, 'terminee', [['squat', [kg(40, 10)]], ['curl', [kg(10, 10)]], ['pullup', [{ reps: 5, at: '' }], 'reps']]),
    w(2, 'terminee', [['squat', [kg(45, 10)]], ['pullup', [{ reps: 15, at: '' }], 'reps']]),
    w(3, 'terminee', [['curl', [kg(15, 10)]]]),
  ])
  expect(bestGain(list)?.exerciseId).toBe('curl')
  const repsOnly = exerciseProgressList([w(1, 'terminee', [['pullup', [{ reps: 5, at: '' }], 'reps']]), w(2, 'terminee', [['pullup', [{ reps: 9, at: '' }], 'reps']])])
  expect(bestGain(repsOnly)?.exerciseId).toBe('pullup')
  expect(bestGain(exerciseProgressList([w(1, 'terminee'), w(2, 'terminee')]))).toBeUndefined()
})

test('formats : valeur, écart signé, pourcentage', () => {
  expect(formatValue('poids', 22.5)).toBe('22,5\u00a0kg')
  expect(formatValue('reps', 9)).toBe('9\u00a0rép.')
  expect(formatValue('duree', 90)).toBe('1 min 30 s')
  expect(formatDelta('poids', 10)).toBe('+10\u00a0kg')
  expect(formatDelta('poids', -2.5)).toBe('−2,5\u00a0kg')
  expect(formatDelta('reps', 4)).toBe('+4\u00a0rép.')
  expect(formatDelta('duree', 15)).toBe('+15 s')
  expect(formatDelta('duree', -75)).toBe('−1 min 15 s')
  expect(formatDelta('poids', 0)).toBe('Stable')
  expect(formatPercent(10, 10)).toBe('+100 %')
  expect(formatPercent(22.5, -2.5)).toBe('−11 %')
  expect(formatPercent(0, 5)).toBeUndefined()
})

test('pourcentage : rien quand il s’arrondit à 0, arrondi symétrique', () => {
  expect(formatPercent(140, 0.5)).toBeUndefined()
  expect(formatPercent(140, -0.5)).toBeUndefined()
  expect(formatPercent(20, 2.5)).toBe('+13 %')
  expect(formatPercent(20, -2.5)).toBe('−13 %')
})

test('textes lus par VoiceOver : unités en toutes lettres', () => {
  expect(spokenValue('poids', 22.5)).toBe('22,5 kg')
  expect(spokenValue('reps', 9)).toBe('9 répétitions')
  expect(spokenValue('reps', 1)).toBe('1 répétition')
  expect(spokenValue('duree', 90)).toBe('1 minute 30 secondes')
  expect(spokenValue('duree', 120)).toBe('2 minutes')
  expect(spokenValue('duree', 45)).toBe('45 secondes')
  expect(spokenDelta('reps', 5)).toBe('+5 répétitions')
  expect(spokenDelta('duree', -75)).toBe('−1 minute 15 secondes')
  expect(spokenDelta('poids', 0)).toBe('stable')
})
