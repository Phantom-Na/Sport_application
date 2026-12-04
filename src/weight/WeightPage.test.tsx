import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { resetDb } from '../test/resetDb'
import { WeightPage } from './WeightPage'

beforeEach(resetDb)

test('saisir « 72,5 » ajoute la pesée', async () => {
  render(<WeightPage />)
  await userEvent.type(screen.getByLabelText('Poids (kg)'), '72,5')
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
  expect(await screen.findByText('72,5 kg')).toBeInTheDocument()
})

test('« abc » → bouton Ajouter désactivé', async () => {
  render(<WeightPage />)
  await userEvent.type(screen.getByLabelText('Poids (kg)'), 'abc')
  expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled()
})

test('recommandation affichée', () => {
  render(<WeightPage />)
  expect(screen.getByText('Pèse-toi au moins une fois par semaine, le matin à jeun.')).toBeInTheDocument()
})

test('Poids revient à Profil et cibles', () => {
  render(<WeightPage />)
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/reglages/profil')
})
