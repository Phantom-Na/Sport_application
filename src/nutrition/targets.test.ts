import { computeBmr, computeTargets } from './targets'

test('BMR homme', () => expect(computeBmr({ sex: 'male', weightKg: 75, heightCm: 180, ageYears: 25 })).toBe(1755))
test('BMR femme', () => expect(computeBmr({ sex: 'female', weightKg: 60, heightCm: 165, ageYears: 30 })).toBeCloseTo(1320.25))

test('cibles homme modéré', () =>
  expect(
    computeTargets({ sex: 'male', weightKg: 75, heightCm: 180, ageYears: 25, activity: 'moderate', surplusKcal: 300, proteinGPerKg: 2, fatPct: 25 }),
  ).toEqual({ kcal: 3020, protein: 150, carbs: 416, fat: 84 }))

test('glucides jamais négatifs', () =>
  expect(
    computeTargets({ sex: 'female', weightKg: 60, heightCm: 165, ageYears: 30, activity: 'sedentary', surplusKcal: 0, proteinGPerKg: 5, fatPct: 60 }).carbs,
  ).toBe(0))
