import type { Workout, WorkoutExercise, WorkoutSet } from '../db/types'
import { clock, formatRest, restFor } from './rest'

const at = (h: number, m = 0) => new Date(2026, 11, 11, h, m).toISOString()
const set = (iso: string): WorkoutSet => ({ weight: 60, reps: 10, at: iso })
const exo = (exerciseId: string, name: string, sets: WorkoutSet[], rest?: number): WorkoutExercise => ({
  exerciseId, name, mode: 'poids', plannedSets: 3, sets, ...(rest === undefined ? {} : { rest }),
})
const workout = (exercises: WorkoutExercise[], restBetween?: number): Workout => ({
  id: 'w', templateId: 't', name: 'Pecs', startedAt: at(17, 50), status: 'en-cours', weeklyGoal: 3, exercises,
  ...(restBetween === undefined ? {} : { restBetween }),
})

test('formatRest et clock', () => {
  expect([0, 45, 90, 120, 300].map(formatRest)).toEqual(['Aucun', '45 s', '1 min 30 s', '2 min', '5 min'])
  expect([84, 5, 120, 0].map(clock)).toEqual(['1:24', '0:05', '2:00', '0:00'])
})

test('même exercice ensuite → repos de l’exercice, depuis l’heure de la dernière série', () => {
  const wk = workout([exo('bench', 'Développé couché', [set(at(18))], 150), exo('dips', 'Dips', [])], 90)
  expect(restFor(wk, 0)).toEqual({ startedAt: Date.parse(at(18)), duration: 150, kind: 'series', nextName: 'Développé couché', nextSet: 2 })
})

test('exercice suivant (ou « Plus tard ») → repos de séance', () => {
  const wk = workout([exo('bench', 'Développé couché', [set(at(18))], 150), exo('dips', 'Dips', [])], 90)
  expect(restFor(wk, 1)).toEqual({ startedAt: Date.parse(at(18)), duration: 90, kind: 'exercice', nextName: 'Dips', nextSet: 1 })
})

test('valeurs absentes → 90 s entre séries, 120 s entre exercices', () => {
  const wk = workout([exo('bench', 'Développé couché', [set(at(18))]), exo('dips', 'Dips', [])])
  expect(restFor(wk, 0)?.duration).toBe(90)
  expect(restFor(wk, 1)?.duration).toBe(120)
})

test('pas de série, plus rien à faire (current −1) ou durée 0 → pas de repos', () => {
  expect(restFor(workout([exo('bench', 'Développé couché', [])]), 0)).toBeUndefined()
  expect(restFor(workout([exo('bench', 'Développé couché', [set(at(18))])]), -1)).toBeUndefined()
  expect(restFor(workout([exo('bench', 'Développé couché', [set(at(18))], 0)]), 0)).toBeUndefined()
  expect(restFor(workout([exo('bench', 'Développé couché', [set(at(18))]), exo('dips', 'Dips', [])], 0), 1)).toBeUndefined()
})

test('la dernière série est celle à l’heure la plus récente, tous exercices confondus', () => {
  const wk = workout([exo('bench', 'Développé couché', [set(at(18))], 150), exo('dips', 'Dips', [set(at(18, 5))], 60)], 100)
  expect(restFor(wk, 0)).toEqual({ startedAt: Date.parse(at(18, 5)), duration: 100, kind: 'exercice', nextName: 'Développé couché', nextSet: 2 })
})

test('une série sans heure valable est ignorée', () => {
  expect(restFor(workout([exo('bench', 'Développé couché', [{ weight: 60, reps: 10, at: '' }])]), 0)).toBeUndefined()
})

test('après un échauffement → repos de l’exercice avant la série 1', () => {
  const wk = workout([{ ...exo('bench', 'Développé couché', [], 120), warmUpSets: [set(at(18, 2))] }])
  expect(restFor(wk, 0)).toEqual({ startedAt: Date.parse(at(18, 2)), duration: 120, kind: 'series', nextName: 'Développé couché', nextSet: 1 })
})
