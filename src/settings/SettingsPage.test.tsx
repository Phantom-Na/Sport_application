import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../app/App'
import pkg from '../../package.json'
import { SettingsPage } from './SettingsPage'

beforeEach(() => {
  location.hash = '#/reglages'
})

test('Réglages affiche Sauvegarde et À propos', async () => {
  render(<App />)
  expect(await screen.findByRole('link', { name: 'Sauvegarde' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'À propos' })).toBeInTheDocument()
})

test('À propos affiche la version', async () => {
  render(<App />)
  await userEvent.click(await screen.findByRole('link', { name: 'À propos' }))
  expect(await screen.findByText(`Sport — version ${pkg.version}`)).toBeInTheDocument()
})

test('lien Profil et cibles vers sa page', async () => {
  render(<App />)
  await userEvent.click(await screen.findByRole('link', { name: 'Profil et cibles' }))
  expect(await screen.findByRole('heading', { name: 'Profil et cibles' })).toBeInTheDocument()
})

test('Mes aliments ne sont plus dans Réglages', async () => {
  render(<App />)
  await screen.findByRole('link', { name: 'Sauvegarde' })
  expect(screen.queryByRole('link', { name: 'Mes aliments' })).toBeNull()
})

test('Mes repas enregistrés ne sont plus dans Réglages', async () => {
  render(<App />)
  await screen.findByRole('link', { name: 'Sauvegarde' })
  expect(screen.queryByRole('link', { name: 'Mes repas enregistrés' })).toBeNull()
})

test("Retour ramène à l'écran d'où l'on vient", async () => {
  location.hash = '#/reglages?retour=%2Fnutrition%2Fcomplements'
  render(<App />)
  expect(await screen.findByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/nutrition/complements')
})

test.each(['#/reglages?retour=https%3A%2F%2Fexemple.fr', '#/reglages'])('retour inconnu ou absent (%s) → Journal', async (hash) => {
  location.hash = hash
  render(<App />)
  expect(await screen.findByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/aujourdhui')
})

test.each(['#/reglages/profil', '#/reglages/sauvegarde', '#/reglages/a-propos'])('%s revient à Réglages', async (hash) => {
  location.hash = hash
  render(<App />)
  expect(await screen.findByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/reglages')
})

test('sauvegarde en retard : « À faire » fait partie du lien, séparé du mot Sauvegarde', async () => {
  render(<SettingsPage backupOverdue />)
  const link = screen.getByRole('link', { name: 'Sauvegarde À faire' })
  expect(link).toHaveAttribute('href', '#/reglages/sauvegarde')
})
