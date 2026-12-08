import { EXERCISES, GROUPS } from './exercises'
import { EXERCISE_COUNT, MUSCLE_GROUP_COUNT } from './libraryStats'

test('les chiffres de l’accueil suivent les données de la bibliothèque', () => {
  expect(EXERCISE_COUNT).toBe(EXERCISES.length)
  expect(MUSCLE_GROUP_COUNT).toBe(GROUPS.filter((g) => g.muscles.length > 0).length)
  expect([EXERCISE_COUNT, MUSCLE_GROUP_COUNT]).toEqual([708, 16])
})
