import { render, screen } from '@testing-library/react'
import { App } from './App'

// L'onglet Programme se charge à part : si un de ses fichiers ne peut pas être récupéré, l'appli ne doit pas devenir blanche.
vi.mock('../programme/ProgrammePage', () => {
  throw new Error('fichier introuvable')
})
vi.mock('../workout/WorkoutModule', () => {
  throw new Error('fichier introuvable')
})

test.each(['#/programme', '#/programme/exercices'])("%s impossible à charger : message, et la barre d'onglets reste utilisable", async (hash) => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  location.hash = hash
  render(<App />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger cet écran')
  expect(screen.getByRole('link', { name: 'Nutrition' })).toBeInTheDocument()
})
