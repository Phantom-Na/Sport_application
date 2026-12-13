import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { resetDb } from '../test/resetDb'
import { NutritionPage } from './NutritionPage'

beforeEach(resetDb)

test('sous-onglet Repas : journées types, repas enregistrés, Mes recettes puis Mes aliments', async () => {
  render(<NutritionPage tab="repas" />)
  expect(await screen.findByRole('heading', { level: 1, name: 'Nutrition' })).toBeInTheDocument()
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Journées types', 'Repas enregistrés', 'Mes recettes', 'Mes aliments'])
  expect(screen.getByRole('button', { name: 'Nouveau repas enregistré' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Créer une recette' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Créer un aliment' })).toBeInTheDocument()
})

test('Créer un aliment prend toute la page ; Annuler ramène au sous-onglet Repas', async () => {
  render(<NutritionPage tab="repas" />)
  await userEvent.click(await screen.findByRole('button', { name: 'Créer un aliment' }))
  expect(screen.getByRole('heading', { level: 1, name: 'Nouvel aliment' })).toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'Sous-onglets Nutrition' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(await screen.findByRole('heading', { level: 2, name: 'Mes aliments' })).toBeInTheDocument()
  expect(screen.getByRole('navigation', { name: 'Sous-onglets Nutrition' })).toBeInTheDocument()
})
