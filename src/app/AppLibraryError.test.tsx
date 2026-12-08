import { render, screen } from '@testing-library/react'
import { act } from 'react'
import { App } from './App'

// Seule la bibliothèque est en panne : Mon programme et la séance doivent rester accessibles (spec 5).
vi.mock('../programme/ProgrammePage', () => {
  throw new Error('fichier introuvable')
})

test('après une panne de la bibliothèque, Mon programme s’ouvre quand même', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  location.hash = '#/programme/exercices?exercice=bench-press&retour=%2Fprogramme%2Fseance'
  render(<App />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger cet écran')
  act(() => {
    location.hash = '#/programme/mon-programme'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
  expect(await screen.findByRole('heading', { level: 1, name: 'Mon programme' })).toBeInTheDocument()
})
