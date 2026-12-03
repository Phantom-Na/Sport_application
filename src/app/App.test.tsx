import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'

beforeEach(() => {
  location.hash = ''
})

test('affiche les trois onglets', () => {
  render(<App />)
  for (const n of ["Aujourd'hui", 'Poids', 'Réglages']) {
    expect(screen.getByRole('link', { name: n })).toBeInTheDocument()
  }
})

test('cliquer sur Poids affiche la page Poids', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('link', { name: 'Poids' }))
  expect(await screen.findByRole('heading', { name: 'Poids' })).toBeInTheDocument()
})
