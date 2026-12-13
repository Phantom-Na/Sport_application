import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { resetDb } from '../test/resetDb'
import { listMeasurements, saveMeasurement } from './bodyRepo'
import { MeasurementsPage } from './MeasurementsPage'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 12, 9), toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('page : retour au profil, repère de mesure, neuf champs', async () => {
  render(<MeasurementsPage />)
  expect(screen.getByRole('heading', { level: 1, name: 'Mensurations' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/reglages/profil')
  expect(screen.getByText('Mesure le matin, toujours du même côté.')).toBeInTheDocument()
  expect(screen.getByLabelText('Date de la mesure')).toHaveValue('2026-12-12')
  expect(await screen.findByLabelText(/^Bras/)).toBeInTheDocument()
  expect(screen.getAllByRole('textbox')).toHaveLength(9)
  expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
})

test('fiche enregistrée, évolution sur deux dates', async () => {
  await saveMeasurement('2026-11-01', { bras: 35.5, taille: 83 })
  render(<MeasurementsPage />)
  await screen.findByRole('table', { name: 'Évolution' })
  await userEvent.type(screen.getByLabelText(/^Bras/), '36,5')
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Fiche du 12 déc. 2026 enregistrée.')
  await vi.waitFor(async () => expect((await listMeasurements()).map((m) => [m.date, m.cm])).toEqual([['2026-11-01', { bras: 35.5, taille: 83 }], ['2026-12-12', { bras: 36.5 }]]))
  const evo = within(screen.getByRole('table', { name: 'Évolution' }))
  expect(await evo.findByRole('row', { name: /^Bras 35,5 cm 36,5 cm \+1 cm$/ })).toBeInTheDocument()
  expect(evo.getByRole('row', { name: /^Taille 83 cm 83 cm$/ })).toBeInTheDocument()
})

test('date déjà notée : champs remplis ; champ vidé → mesure retirée', async () => {
  await saveMeasurement('2026-12-01', { bras: 36, cou: 40 })
  render(<MeasurementsPage />)
  fireEvent.change(screen.getByLabelText('Date de la mesure'), { target: { value: '2026-12-01' } })
  // Le champ s'affiche vide avant que la fiche soit lue : on attend la valeur elle-même.
  await vi.waitFor(() => expect(screen.getByLabelText(/^Cou/)).toHaveValue('40'))
  expect(screen.getByLabelText(/^Bras/)).toHaveValue('36')
  await userEvent.clear(screen.getByLabelText(/^Cou/))
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  await vi.waitFor(async () => expect((await listMeasurements()).map((m) => m.cm)).toEqual([{ bras: 36 }]))
})

test('tout vidé sur une date notée : Enregistrer désactivé', async () => {
  await saveMeasurement('2026-12-12', { cou: 40 })
  render(<MeasurementsPage />)
  await vi.waitFor(() => expect(screen.getByLabelText(/^Cou/)).toHaveValue('40'))
  await userEvent.clear(screen.getByLabelText(/^Cou/))
  expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
})

test('valeur refusée : message sous le champ une fois quitté, Enregistrer désactivé', async () => {
  render(<MeasurementsPage />)
  const taille = await screen.findByLabelText(/^Taille/)
  await userEvent.type(taille, '300')
  expect(screen.queryByText('De 10 à 250 cm')).toBeNull()
  await userEvent.tab()
  expect(screen.getByText('De 10 à 250 cm')).toBeInTheDocument()
  expect(taille).toHaveAttribute('aria-invalid', 'true')
  await userEvent.type(screen.getByLabelText(/^Bras/), '36')
  expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
})

test('Fiches : plus récente en haut ; Modifier met la date dans la saisie ; Supprimer demande confirmation', async () => {
  await saveMeasurement('2026-11-01', { bras: 35, taille: 83 })
  await saveMeasurement('2026-12-01', { bras: 36.5, taille: 82 })
  render(<MeasurementsPage />)
  const list = within(await screen.findByRole('list', { name: 'Fiches' }))
  const items = await list.findAllByRole('listitem')
  expect(items.map((li) => li.textContent)).toEqual([expect.stringContaining('1 déc. 2026Bras 36,5 · Taille 82'), expect.stringContaining('1 nov. 2026Bras 35 · Taille 83')])
  await userEvent.click(list.getByRole('button', { name: 'Modifier la fiche du 1 nov. 2026' }))
  expect(screen.getByLabelText('Date de la mesure')).toHaveValue('2026-11-01')
  expect(screen.getByLabelText(/^Bras/)).toHaveValue('35')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  await userEvent.click(list.getByRole('button', { name: 'Supprimer la fiche du 1 déc. 2026' }))
  expect(confirm).toHaveBeenLastCalledWith('Supprimer la fiche du 1 déc. 2026 ?')
  expect(await listMeasurements()).toHaveLength(2)
  await userEvent.click(list.getByRole('button', { name: 'Supprimer la fiche du 1 déc. 2026' }))
  await vi.waitFor(async () => expect((await listMeasurements()).map((m) => m.date)).toEqual(['2026-11-01']))
})

test('relecture : changer de date garde les mesures tapées et pas encore enregistrées', async () => {
  render(<MeasurementsPage />)
  await userEvent.type(await screen.findByLabelText(/^Bras/), '36,5')
  fireEvent.change(screen.getByLabelText('Date de la mesure'), { target: { value: '2026-12-11' } })
  expect(screen.getByLabelText(/^Bras/)).toHaveValue('36,5')
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  await vi.waitFor(async () => expect((await listMeasurements()).map((m) => [m.date, m.cm])).toEqual([['2026-12-11', { bras: 36.5 }]]))
})

test('relecture : après l’enregistrement, une autre date sans fiche repart de champs vides', async () => {
  render(<MeasurementsPage />)
  await userEvent.type(await screen.findByLabelText(/^Bras/), '36,5')
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  await screen.findByRole('status')
  fireEvent.change(screen.getByLabelText('Date de la mesure'), { target: { value: '2026-12-11' } })
  await vi.waitFor(() => expect(screen.getByLabelText(/^Bras/)).toHaveValue(''))
})
