import { scaleNutrients, sumNutrients, sumOptional } from './nutrients'

test('scale 80 g', () =>
  expect(scaleNutrients({ kcal: 375, protein: 13, carbs: 60, fat: 7 }, 80)).toEqual({ kcal: 300, protein: 10.4, carbs: 48, fat: 5.6 }))

test('scale garde les valeurs non renseignées', () =>
  expect(scaleNutrients({ kcal: 100, protein: null, carbs: 10, fat: null }, 50)).toEqual({ kcal: 50, protein: null, carbs: 5, fat: null }))

test('valeur n.d. → comptée 0 et total incomplet', () =>
  expect(
    sumNutrients([
      { kcal: 100, protein: null, carbs: 10, fat: 1 },
      { kcal: 50, protein: 5, carbs: 0, fat: 0 },
    ]),
  ).toEqual({ kcal: 150, protein: 5, carbs: 10, fat: 1, incomplete: true }))

test('liste vide → zéro, complet', () => expect(sumNutrients([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0, incomplete: false }))

test('mise à l’échelle des nouvelles valeurs, marque gardée, rien ajouté', () => {
  expect(
    scaleNutrients({ kcal: 100, protein: 10, carbs: null, fat: 1, fiber: 4, salt: null, micros: { iron: 2, vitD: null }, partial: ['fiber'] }, 50),
  ).toStrictEqual({ kcal: 50, protein: 5, carbs: null, fat: 0.5, fiber: 2, salt: null, micros: { iron: 1, vitD: null }, partial: ['fiber'] })
  expect(scaleNutrients({ kcal: 100, protein: 10, carbs: 0, fat: 1 }, 50)).toStrictEqual({ kcal: 50, protein: 5, carbs: 0, fat: 0.5 })
})

test('sumOptional : absent = non renseigné, compté 0', () => {
  expect(sumOptional([{ kcal: 1, protein: 1, carbs: 1, fat: 1 }], 'fiber')).toEqual({ total: 0, known: false, incomplete: true })
  expect(sumOptional([{ kcal: 1, protein: 1, carbs: 1, fat: 1, fiber: 3 }, { kcal: 1, protein: 1, carbs: 1, fat: 1 }], 'fiber')).toEqual({
    total: 3,
    known: true,
    incomplete: true,
  })
  expect(
    sumOptional(
      [
        { kcal: 1, protein: 1, carbs: 1, fat: 1, micros: { iron: 1.5 } },
        { kcal: 1, protein: 1, carbs: 1, fat: 1, micros: { iron: 2 } },
      ],
      'iron',
    ),
  ).toEqual({ total: 3.5, known: true, incomplete: false })
  expect(sumOptional([{ kcal: 1, protein: 1, carbs: 1, fat: 1, fiber: 2, partial: ['fiber'] }], 'fiber')).toEqual({ total: 2, known: true, incomplete: true })
  expect(sumOptional([], 'fiber')).toEqual({ total: 0, known: false, incomplete: false })
})

test('sumNutrients : une macro partielle rend le total incomplet', () => {
  expect(sumNutrients([{ kcal: 10, protein: 1, carbs: 1, fat: 1, partial: ['protein'] }]).incomplete).toBe(true)
  expect(sumNutrients([{ kcal: 10, protein: 1, carbs: 1, fat: 1, partial: ['fiber'] }]).incomplete).toBe(false)
})
