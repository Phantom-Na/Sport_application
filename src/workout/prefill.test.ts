import type { WorkoutExercise } from '../db/types'
import { lastTimeSets, prefill, START } from './prefill'
import { kg, w } from './testWorkouts'

const ex = (sets: WorkoutExercise['sets'], mode: WorkoutExercise['mode'] = 'poids'): WorkoutExercise => ({ exerciseId: 'bench', name: 'bench', mode, plannedSets: 3, sets })

test('série 1 = série 1 de la dernière fois', () => {
  expect(prefill(ex([]), 0, [kg(60, 10), kg(60, 9)])).toEqual({ weight: 60, reps: 10 })
})

test('série 2 = série 1 validée de la séance', () => {
  expect(prefill(ex([{ weight: 62.5, reps: 8, at: 'x' }]), 1, [kg(60, 10), kg(60, 9)])).toEqual({ weight: 62.5, reps: 8 })
})

test('jamais fait = départ', () => {
  expect(START).toEqual({ poids: { weight: 20, reps: 10 }, reps: { reps: 10 }, duree: { seconds: 30 } })
  expect(prefill(ex([]), 0, undefined)).toEqual({ weight: 20, reps: 10 })
  expect(prefill(ex([], 'duree'), 0, undefined)).toEqual({ seconds: 30 })
  expect(prefill(ex([], 'reps'), 0, [])).toEqual({ reps: 10 })
})

test('lastTimeSets : dernière séance finie du même exercice et du même mode', () => {
  const old = w(7, 'terminee', [['bench', [kg(55, 10)]]])
  const recent = w(8, 'incomplete', [['bench', [kg(60, 10), kg(60, 9)]]])
  const otherMode = w(9, 'terminee', [['bench', [{ reps: 20, at: '' }], 'reps']])
  const running = w(10, 'en-cours', [['bench', [kg(80, 1)]]])
  expect(lastTimeSets('bench', 'poids', [running, old, otherMode, recent])).toEqual([kg(60, 10), kg(60, 9)])
  expect(lastTimeSets('bench', 'reps', [running, old, otherMode, recent])).toEqual([{ reps: 20, at: '' }])
  expect(lastTimeSets('curl', 'poids', [old])).toBeUndefined()
})
