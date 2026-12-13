import type { LogMode, WorkoutExercise, WorkoutSet } from '../db/types'
import { lastTimeSets, lastTimeWarmUps, prefill, START, warmUpPrefill } from './prefill'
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

const warm = (sets: WorkoutSet[], warmUpSets: WorkoutSet[], mode: LogMode = 'poids'): WorkoutExercise => ({ ...ex(sets, mode), warmUpSets })

test('échauffement 1 : la moitié de la série 1 proposée (2,5 kg inférieur, mêmes rép.) ; en répétitions la moitié au-dessus', () => {
  expect(warmUpPrefill(ex([]), undefined, [kg(67.5, 8)])).toEqual({ values: { weight: 32.5, reps: 8 }, hint: 'la moitié de ta série 1' })
  expect(warmUpPrefill(ex([]), undefined, undefined)).toEqual({ values: { weight: 10, reps: 10 }, hint: 'la moitié de ta série 1' })
  expect(warmUpPrefill(ex([], 'reps'), undefined, [{ reps: 7, at: '' }]).values).toEqual({ reps: 4 })
  expect(warmUpPrefill(ex([], 'reps'), undefined, [{ reps: 1, at: '' }]).values).toEqual({ reps: 1 })
})

test('échauffement : comme la dernière fois, puis comme le précédent', () => {
  expect(warmUpPrefill(ex([]), [kg(40, 10), kg(50, 5)], [kg(65, 8)])).toEqual({ values: { weight: 40, reps: 10 }, hint: 'comme la dernière fois' })
  expect(warmUpPrefill(warm([], [{ weight: 45, reps: 6, at: 'x' }]), [kg(40, 10)], undefined)).toEqual({ values: { weight: 45, reps: 6 }, hint: 'comme l’échauffement 1' })
})

test('lastTimeWarmUps : dernière séance finie qui en avait, même exercice et même mode', () => {
  const withWarm = w(7, 'terminee', [['bench', [kg(60, 10)]]])
  withWarm.exercises[0].warmUpSets = [kg(40, 10)]
  const without = w(8, 'terminee', [['bench', [kg(62.5, 10)]]])
  expect(lastTimeWarmUps('bench', 'poids', [withWarm, without])).toEqual([kg(40, 10)])
  expect(lastTimeWarmUps('bench', 'reps', [withWarm])).toBeUndefined()
  expect(lastTimeSets('bench', 'poids', [withWarm, without])).toEqual([kg(62.5, 10)])
})
