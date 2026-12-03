import { scaleNutrients, sumNutrients } from './nutrients'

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
