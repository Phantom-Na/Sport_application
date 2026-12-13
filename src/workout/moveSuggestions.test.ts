import { suggestedStretches } from './moveSuggestions'

test('étirements des groupes travaillés, dans l’ordre des groupes, chacun une fois', () => {
  const r = suggestedStretches([{ exerciseId: 'barbell-curl' }, { exerciseId: 'bench-press' }, { exerciseId: 'perso:x' }], [{ id: 'perso:x', name: 'X', mode: 'poids', group: 'triceps' }])
  // Biceps : la bibliothèque n'a aucun étirement des biceps, le groupe n'apparaît pas.
  expect(r.map((g) => g.group.id)).toEqual(['pectoraux', 'triceps'])
  expect(r[0].stretches.map((e) => e.id)).toContain('doorway-chest-stretch')
  expect(r.every((g) => g.stretches.every((e) => e.category === 'stretching'))).toBe(true)
  const ids = r.flatMap((g) => g.stretches.map((e) => e.id))
  expect(new Set(ids).size).toBe(ids.length)
  expect(r.find((g) => g.group.id === 'triceps')?.stretches.map((e) => e.id)).toContain('overhead-triceps-stretch')
})

test('exercices perso sans groupe : aucune suggestion', () => {
  expect(suggestedStretches([{ exerciseId: 'perso:y' }], [{ id: 'perso:y', name: 'Y', mode: 'poids' }])).toEqual([])
})
