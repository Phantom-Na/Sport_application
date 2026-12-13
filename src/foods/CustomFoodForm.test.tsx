import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { CustomFoodForm } from './CustomFoodForm'
import { saveCustomFood } from './foodsRepo'

beforeEach(resetDb)

const LABELS = ['Fibres (g / 100 g, facultatif)', 'Sucres (g / 100 g, facultatif)', 'Sel (g / 100 g, facultatif)']

async function fillMacros() {
  await userEvent.type(screen.getByLabelText('Nom'), 'Pain complet')
  await userEvent.type(screen.getByLabelText('Calories (kcal / 100 g)'), '250')
  await userEvent.type(screen.getByLabelText('Protéines (g / 100 g)'), '9')
  await userEvent.type(screen.getByLabelText('Glucides (g / 100 g)'), '45')
  await userEvent.type(screen.getByLabelText('Lipides (g / 100 g)'), '2')
}
const saveButton = () => screen.getByRole('button', { name: "Enregistrer l'aliment" })

test('trois champs facultatifs après les lipides ; vides : enregistrement sans ces valeurs', async () => {
  const onSaved = vi.fn()
  render(<CustomFoodForm onSaved={onSaved} />)
  const labels = Array.from(document.querySelectorAll('label')).map((l) => l.textContent)
  expect(labels.slice(labels.indexOf('Lipides (g / 100 g)') + 1, labels.indexOf('Lipides (g / 100 g)') + 4)).toEqual(LABELS)
  await fillMacros()
  await userEvent.click(saveButton())
  const [food] = await db.customFoods.toArray()
  expect(food.per100).toStrictEqual({ kcal: 250, protein: 9, carbs: 45, fat: 2 })
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ per100: { kcal: 250, protein: 9, carbs: 45, fat: 2 } }))
})

test('fibres, sucres et sel enregistrés ; 0 accepté', async () => {
  render(<CustomFoodForm onSaved={vi.fn()} />)
  await fillMacros()
  await userEvent.type(screen.getByLabelText(LABELS[0]), '6,5')
  await userEvent.type(screen.getByLabelText(LABELS[1]), '0')
  await userEvent.type(screen.getByLabelText(LABELS[2]), '1,2')
  await userEvent.click(saveButton())
  const [food] = await db.customFoods.toArray()
  expect(food.per100).toStrictEqual({ kcal: 250, protein: 9, carbs: 45, fat: 2, fiber: 6.5, sugars: 0, salt: 1.2 })
})

test('fibres illisibles → bouton grisé', async () => {
  render(<CustomFoodForm onSaved={vi.fn()} />)
  await fillMacros()
  await userEvent.type(screen.getByLabelText(LABELS[0]), 'abc')
  expect(saveButton()).toBeDisabled()
})

test('modifier un aliment à code-barres et vider ses fibres : code gardé, fibres retirées', async () => {
  const ref = await saveCustomFood({ name: 'Pain', per100: { kcal: 250, protein: 9, carbs: 45, fat: 2, fiber: 6 }, barcode: '3017620422003' })
  const initial = (await db.customFoods.get(ref.slice('custom:'.length)))!
  render(<CustomFoodForm initial={initial} onSaved={vi.fn()} />)
  expect(screen.getByLabelText(LABELS[0])).toHaveValue('6')
  await userEvent.clear(screen.getByLabelText(LABELS[0]))
  await userEvent.click(saveButton())
  const food = (await db.customFoods.get(initial.id))!
  expect(food.barcode).toBe('3017620422003')
  expect(food.per100).toStrictEqual({ kcal: 250, protein: 9, carbs: 45, fat: 2 })
})
