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

test('pastille sur Réglages quand la sauvegarde est en retard', async () => {
  const { db } = await import('../db/db')
  await db.meta.put({ key: 'lastBackupAt', value: '2020-01-01T00:00:00.000Z' })
  render(<App />)
  const tab = screen.getByRole('link', { name: 'Réglages' })
  await vi.waitFor(() => expect(tab.querySelector('.badge')).not.toBeNull())
  await db.meta.delete('lastBackupAt')
})

test('la route sauvegarde affiche la page Sauvegarde', async () => {
  location.hash = '#/reglages/sauvegarde'
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Sauvegarde' })).toBeInTheDocument()
})

test('la page par défaut est le journal du jour', async () => {
  render(<App />)
  expect(await screen.findByRole('button', { name: '+ Nouveau repas' })).toBeInTheDocument()
})

test('la route semaine affiche les 7 jours finissant au jour donné', async () => {
  location.hash = '#/aujourdhui/semaine?d=2026-12-03'
  render(<App />)
  expect(await screen.findByRole('heading', { name: '7 derniers jours' })).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: /^ven\. 27/ })).toHaveAttribute('href', '#/aujourdhui?d=2026-11-27')
})
