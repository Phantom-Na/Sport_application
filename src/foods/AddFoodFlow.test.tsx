import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addPortion, resetCiqualCache, saveCustomFood } from './foodsRepo'
import { AddFoodFlow } from './AddFoodFlow'

const CIQUAL = {
  version: '2020',
  foods: [
    [36018, 'Poulet, filet, sans peau, cuit', 157, 29.7, 0, 3.9],
    [22000, 'Œuf, cru', 140, 12.7, 0, 9.83],
    [9811, 'Pâtes sèches, cuites', 157, 5.51, null, 0],
  ],
}

beforeEach(async () => {
  await resetDb()
  resetCiqualCache()
  vi.unstubAllGlobals()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => CIQUAL }))
})

const setup = () => {
  const onAdd = vi.fn().mockResolvedValue(undefined)
  const onClose = vi.fn()
  render(<AddFoodFlow onAdd={onAdd} onClose={onClose} />)
  return { onAdd, onClose }
}

test('rechercher, choisir, 80 g, ajouter', async () => {
  const { onAdd } = setup()
  await userEvent.type(screen.getByLabelText('Rechercher un aliment'), 'poulet')
  await userEvent.click(await screen.findByRole('button', { name: /^Poulet, filet, sans peau, cuit/ }))
  await userEvent.type(screen.getByLabelText('Quantité (g)'), '80')
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
  expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ ref: 'ciqual:36018', name: 'Poulet, filet, sans peau, cuit' }), 80)
})

test('portion : 2 × 1 dose (30 g) → 60 g', async () => {
  const ref = await saveCustomFood({ name: 'Whey vanille', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  await addPortion(ref, '1 dose', 30)
  const { onAdd } = setup()
  await userEvent.type(screen.getByLabelText('Rechercher un aliment'), 'whey')
  await userEvent.click(await screen.findByRole('button', { name: /^Whey vanille/ }))
  await userEvent.click(await screen.findByRole('button', { name: '1 dose (30 g)' }))
  await userEvent.type(screen.getByLabelText('Nombre de portions'), '2')
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
  expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ ref }), 60)
})

test.each(['0', 'abc'])('quantité « %s » → Ajouter désactivé', async (q) => {
  setup()
  await userEvent.type(screen.getByLabelText('Rechercher un aliment'), 'oeuf')
  await userEvent.click(await screen.findByRole('button', { name: /^Œuf, cru/ }))
  expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled()
  await userEvent.type(screen.getByLabelText('Quantité (g)'), q)
  expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled()
})

test('créer un aliment puis passer à la quantité', async () => {
  setup()
  await userEvent.click(screen.getByRole('button', { name: 'Créer un aliment' }))
  await userEvent.type(screen.getByLabelText('Nom'), 'Barre protéinée')
  await userEvent.type(screen.getByLabelText('Calories (kcal / 100 g)'), '350')
  await userEvent.type(screen.getByLabelText('Protéines (g / 100 g)'), '30')
  await userEvent.type(screen.getByLabelText('Glucides (g / 100 g)'), '35')
  await userEvent.type(screen.getByLabelText('Lipides (g / 100 g)'), '0')
  await userEvent.click(screen.getByRole('button', { name: "Enregistrer l'aliment" }))
  expect(await screen.findByLabelText('Quantité (g)')).toBeInTheDocument()
  expect(screen.getByText('Barre protéinée')).toBeInTheDocument()
  expect(await db.customFoods.count()).toBe(1)
})

test('table CIQUAL indisponible → message, aliments perso cherchables', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
  await saveCustomFood({ name: 'Whey vanille', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  setup()
  expect(
    await screen.findByText("La table d'aliments n'est pas disponible pour l'instant. Tes aliments perso restent utilisables."),
  ).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Rechercher un aliment'), 'whey')
  expect(await screen.findByRole('button', { name: /^Whey vanille/ })).toBeInTheDocument()
})

test('requête vide → sections Favoris et Récents', async () => {
  await db.favorites.put({ foodRef: 'ciqual:22000' })
  await db.entries.add({
    id: 'e',
    mealId: 'm',
    foodRef: 'ciqual:9811',
    foodName: 'Pâtes sèches, cuites',
    grams: 100,
    per100: { kcal: 157, protein: 5.51, carbs: null, fat: 0 },
    createdAt: 1,
  })
  setup()
  expect(await screen.findByRole('heading', { name: 'Favoris' })).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: 'Récents' })).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: /^Œuf, cru/ })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^Pâtes sèches, cuites/ })).toBeInTheDocument()
})

test('passer de grammes à une portion vide la quantité (30 g ne devient pas 30 doses)', async () => {
  const ref = 'ciqual:36018'
  await addPortion(ref, '1 dose', 30)
  setup()
  await userEvent.type(screen.getByLabelText('Rechercher un aliment'), 'poulet')
  await userEvent.click(await screen.findByRole('button', { name: /^Poulet, filet/ }))
  await userEvent.type(screen.getByLabelText('Quantité (g)'), '30')
  await userEvent.click(await screen.findByRole('button', { name: '1 dose (30 g)' }))
  expect(screen.getByLabelText('Nombre de portions')).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled()
  await userEvent.type(screen.getByLabelText('Nombre de portions'), '2')
  await userEvent.click(screen.getByRole('button', { name: 'Grammes' }))
  expect(screen.getByLabelText('Quantité (g)')).toHaveValue('')
})

test('double toucher sur Ajouter → une seule ligne', async () => {
  let release: () => void = () => {}
  const onAdd = vi.fn(() => new Promise<void>((r) => (release = r)))
  render(<AddFoodFlow onAdd={onAdd} onClose={() => {}} />)
  await userEvent.type(screen.getByLabelText('Rechercher un aliment'), 'poulet')
  await userEvent.click(await screen.findByRole('button', { name: /^Poulet, filet/ }))
  await userEvent.type(screen.getByLabelText('Quantité (g)'), '80')
  await userEvent.dblClick(screen.getByRole('button', { name: 'Ajouter' }))
  release()
  expect(onAdd).toHaveBeenCalledTimes(1)
})
