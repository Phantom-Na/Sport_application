import { render, screen } from '@testing-library/react'
import { App } from './App'

// L'onglet Programme se charge à part : si ce fichier ne peut pas être récupéré, l'appli ne doit pas devenir blanche.
vi.mock('../programme/ProgrammePage', () => {
  throw new Error('fichier introuvable')
})

test("onglet Programme impossible à charger : message, et la barre d'onglets reste utilisable", async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  location.hash = '#/programme'
  render(<App />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger cet écran')
  expect(screen.getByRole('link', { name: 'Repas' })).toBeInTheDocument()
})
