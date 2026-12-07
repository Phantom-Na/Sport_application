import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../app/App'
import pkg from '../../package.json'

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

test('lien Mes aliments vers sa page', async () => {
  render(<App />)
  await userEvent.click(await screen.findByRole('link', { name: 'Mes aliments' }))
  expect(await screen.findByRole('heading', { name: 'Mes aliments' })).toBeInTheDocument()
})

test('Mes repas enregistrés ne sont plus dans Réglages', async () => {
  render(<App />)
  await screen.findByRole('link', { name: 'Sauvegarde' })
  expect(screen.queryByRole('link', { name: 'Mes repas enregistrés' })).toBeNull()
})

test("Retour ramène à l'écran d'où l'on vient", async () => {
  location.hash = '#/reglages?retour=%2Frepas'
  render(<App />)
  expect(await screen.findByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/repas')
})

test.each(['#/reglages?retour=https%3A%2F%2Fexemple.fr', '#/reglages'])('retour inconnu ou absent (%s) → Journal', async (hash) => {
  location.hash = hash
  render(<App />)
  expect(await screen.findByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/aujourdhui')
})

test.each(['#/reglages/profil', '#/reglages/aliments', '#/reglages/sauvegarde', '#/reglages/a-propos'])('%s revient à Réglages', async (hash) => {
  location.hash = hash
  render(<App />)
  expect(await screen.findByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/reglages')
})
