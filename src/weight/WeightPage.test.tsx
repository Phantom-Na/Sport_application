import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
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

test('supprimer une pesée demande confirmation ; « Annuler » la garde', async () => {
  await db.weighIns.add({ id: 'w1', date: '2026-12-01', kg: 70 })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<WeightPage />)
  await userEvent.click(await screen.findByRole('button', { name: /Supprimer la pesée/ }))
  expect(confirm).toHaveBeenCalledWith('Supprimer la pesée du mar. 1 déc. 2026 (70 kg) ?')
  expect(await db.weighIns.count()).toBe(1)
  confirm.mockReturnValue(true)
  await userEvent.click(screen.getByRole('button', { name: /Supprimer la pesée/ }))
  await vi.waitFor(async () => expect(await db.weighIns.count()).toBe(0))
  confirm.mockRestore()
})

test('courbe : graduations en vrais kilos avec virgule, dates aux extrémités, légende', async () => {
  await db.weighIns.bulkAdd([
    { id: 'a', date: '2026-10-05', kg: 72 },
    { id: 'b', date: '2026-12-01', kg: 76.4 },
  ])
  render(<WeightPage />)
  const chart = await screen.findByRole('img', { name: 'Courbe de poids du 5 oct. au 1 déc. : de 72 kg à 76,4 kg' })
  expect(within(chart).getByText('76,4 kg')).toBeInTheDocument()
  expect(within(chart).getByText('72 kg')).toBeInTheDocument()
  expect(within(chart).getByText('5 oct.')).toBeInTheDocument()
  expect(within(chart).getByText('1 déc.')).toBeInTheDocument()
  expect(screen.getByText('Chaque pesée')).toBeInTheDocument()
  expect(screen.getByText('Moyenne de la semaine')).toBeInTheDocument()
})

test('courbe : deux pesées presque égales → une seule graduation, pas de textes superposés', async () => {
  await db.weighIns.bulkAdd([
    { id: 'a', date: '2026-11-30', kg: 72.25 },
    { id: 'b', date: '2026-12-01', kg: 72.3 },
  ])
  render(<WeightPage />)
  const chart = await screen.findByRole('img', { name: /^Courbe de poids/ })
  expect(within(chart).getAllByText(/kg$/)).toHaveLength(1)
})
