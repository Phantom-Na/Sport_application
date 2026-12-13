import { defaultMoveSeconds, doneCount, pendingIndex, stepDuration } from './moves'

test('pas de 15 s jusqu’à 2 min, puis de 1 min ; de 15 s à 15 min', () => {
  expect([15, 30, 105, 120, 180, 840, 900].map((s) => stepDuration(s, 1))).toEqual([30, 45, 120, 180, 240, 900, 900])
  expect([15, 30, 120, 180, 900].map((s) => stepDuration(s, -1))).toEqual([15, 15, 105, 120, 840])
})

test('durée proposée : 5 min pour le cardio, 30 s sinon', () => {
  expect([defaultMoveSeconds('cardio'), defaultMoveSeconds('stretching'), defaultMoveSeconds('strength')]).toEqual([300, 30, 30])
})

test('pendingIndex et doneCount', () => {
  const m = (status?: 'fait' | 'passe') => ({ exerciseId: 'x', name: 'x', seconds: 30, images: [], ...(status ? { status } : {}) })
  expect(pendingIndex(undefined)).toBe(-1)
  expect(pendingIndex([m('fait'), m('passe'), m(), m()])).toBe(2)
  expect(pendingIndex([m('fait')])).toBe(-1)
  expect(doneCount([m('fait'), m('passe'), m()])).toBe(1)
  expect(doneCount(undefined)).toBe(0)
})
