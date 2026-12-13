import type { Sex } from '../db/types'
import { FIBER_TARGET_G, MICRO_LABELS, microReferences, SALT_MAX_G } from './references'

const DAY = new Date('2026-12-13T12:00:00')

test.each([
  ['male', '2003-01-01', 1000, 380, 11.7],
  ['female', '1990-01-01', 950, 300, 9.3],
  ['male', '2010-01-01', 1000, 380, 11.7],
])('repères : %s né le %s', (sex, birth, ca, mg, zn) => {
  const r = microReferences({ sex: sex as Sex, birthDate: birth }, DAY)!
  expect([r.calcium, r.magnesium, r.zinc, r.iron, r.potassium, r.vitD, r.vitC, r.vitB12]).toEqual([ca, mg, zn, 11, 3500, 15, 110, 4])
})

test('calcium : 1 000 mg à 24 ans, 950 mg à 25 ans', () => {
  expect(microReferences({ sex: 'male', birthDate: '2001-12-14' }, DAY)!.calcium).toBe(1000)
  expect(microReferences({ sex: 'male', birthDate: '2001-12-13' }, DAY)!.calcium).toBe(950)
})

test('sans profil : pas de repères', () => expect(microReferences(undefined, DAY)).toBeNull())

test('fibres 30 g, sel 5 g ; libellés et unités', () => {
  expect([FIBER_TARGET_G, SALT_MAX_G]).toEqual([30, 5])
  expect(MICRO_LABELS.vitD).toEqual({ label: 'Vitamine D', unit: 'µg' })
  expect(MICRO_LABELS.iron).toEqual({ label: 'Fer', unit: 'mg' })
})
