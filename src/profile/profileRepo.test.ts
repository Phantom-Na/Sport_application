import type { Profile } from '../db/types'
import { resetDb } from '../test/resetDb'
import { addWeighIn } from '../weight/weightRepo'
import { NoWeighInError, getProfile, recalculateTargets, saveProfile, setManualTargets } from './profileRepo'

const base: Profile = {
  id: 'me',
  sex: 'male',
  birthDate: '2001-06-15',
  heightCm: 180,
  activity: 'moderate',
  surplusKcal: 300,
  proteinGPerKg: 2,
  fatPct: 25,
  targets: null,
  manualTargets: false,
}

beforeEach(resetDb)

test('recalculer les cibles', async () => {
  await saveProfile(base)
  await addWeighIn('2026-12-01', 75)
  expect(await recalculateTargets(new Date(2026, 11, 3))).toEqual({ kcal: 3020, protein: 150, carbs: 416, fat: 84 })
  expect((await getProfile())?.targets).toEqual({ kcal: 3020, protein: 150, carbs: 416, fat: 84 })
})

test('une nouvelle pesée ne change pas les cibles', async () => {
  await saveProfile(base)
  await addWeighIn('2026-12-01', 75)
  await recalculateTargets(new Date(2026, 11, 3))
  await addWeighIn('2026-12-08', 80)
  expect((await getProfile())?.targets).toEqual({ kcal: 3020, protein: 150, carbs: 416, fat: 84 })
})

test('sans pesée → NoWeighInError', async () => {
  await saveProfile(base)
  await expect(recalculateTargets(new Date(2026, 11, 3))).rejects.toBeInstanceOf(NoWeighInError)
})

test('cibles manuelles puis recalcul', async () => {
  await saveProfile(base)
  await addWeighIn('2026-12-01', 75)
  await setManualTargets({ kcal: 3200, protein: 160, carbs: 420, fat: 90 })
  expect((await getProfile())?.manualTargets).toBe(true)
  await recalculateTargets(new Date(2026, 11, 3))
  expect((await getProfile())?.manualTargets).toBe(false)
})
