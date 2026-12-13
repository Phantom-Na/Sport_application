import { render, screen } from '@testing-library/react'
import { putPhoto, saveMeasurement } from '../body/bodyRepo'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { ProfilePage } from './ProfilePage'

beforeEach(resetDb)

async function fillProfile() {
  await userEvent.selectOptions(screen.getByLabelText('Sexe'), 'male')
  await userEvent.type(screen.getByLabelText('Date de naissance'), '2001-06-15')
  await userEvent.type(screen.getByLabelText('Taille (cm)'), '180')
}

test('sans pesée : champ Poids actuel, enregistré comme pesée du jour', async () => {
  render(<ProfilePage />)
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Recalculer mes cibles' })).toBeEnabled())
  await fillProfile()
  await userEvent.type(await screen.findByLabelText('Poids actuel (kg)'), '75')
  await userEvent.click(screen.getByRole('button', { name: 'Recalculer mes cibles' }))
  await vi.waitFor(async () => expect(await db.weighIns.count()).toBe(1))
  expect((await db.weighIns.toArray())[0].kg).toBe(75)
  expect(await screen.findByDisplayValue('150')).toBeInTheDocument()
})

test('cibles manuelles : confirmation avant recalcul', async () => {
  await db.weighIns.add({ id: 'w', date: '2026-12-01', kg: 75 })
  await db.profile.put({
    id: 'me',
    sex: 'male',
    birthDate: '2001-06-15',
    heightCm: 180,
    activity: 'moderate',
    surplusKcal: 300,
    proteinGPerKg: 2,
    fatPct: 25,
    targets: { kcal: 3200, protein: 160, carbs: 420, fat: 90 },
    manualTargets: true,
  })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<ProfilePage />)
  await screen.findByDisplayValue('180')
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Recalculer mes cibles' })).toBeEnabled())
  await userEvent.click(screen.getByRole('button', { name: 'Recalculer mes cibles' }))
  expect(confirm).toHaveBeenCalledWith('Tes cibles manuelles seront remplacées. Continuer ?')
  expect((await db.profile.get('me'))?.targets?.kcal).toBe(3200)
})

test('modifier une cible la rend manuelle', async () => {
  await db.weighIns.add({ id: 'w', date: '2026-12-01', kg: 75 })
  await db.profile.put({
    id: 'me', sex: 'male', birthDate: '2001-06-15', heightCm: 180, activity: 'moderate',
    surplusKcal: 300, proteinGPerKg: 2, fatPct: 25,
    targets: { kcal: 3020, protein: 150, carbs: 416, fat: 84 }, manualTargets: false,
  })
  render(<ProfilePage />)
  const kcal = await screen.findByLabelText('Calories (kcal)')
  await userEvent.clear(kcal)
  await userEvent.type(kcal, '3100')
  await userEvent.tab()
  await vi.waitFor(async () => expect((await db.profile.get('me'))?.targets?.kcal).toBe(3100))
  expect((await db.profile.get('me'))?.manualTargets).toBe(true)
})

test('ligne Poids avec la dernière pesée', async () => {
  const { addWeighIn } = await import('../weight/weightRepo')
  await addWeighIn('2026-12-03', 78.4)
  render(<ProfilePage />)
  const row = await screen.findByRole('link', { name: /^Poids/ })
  await vi.waitFor(() => expect(row).toHaveTextContent('78,4 kg'))
  expect(row).toHaveAttribute('href', '#/reglages/profil/poids')
})

test('ligne Poids sans pesée', async () => {
  render(<ProfilePage />)
  const row = await screen.findByRole('link', { name: /^Poids/ })
  await vi.waitFor(() => expect(row).toHaveTextContent('Aucune pesée'))
  expect(row).toHaveAttribute('href', '#/reglages/profil/poids')
})

test('lignes Mensurations et Photos sans rien noté', async () => {
  render(<ProfilePage />)
  const measures = await screen.findByRole('link', { name: /^Mensurations/ })
  await vi.waitFor(() => expect(measures).toHaveTextContent('Aucune mesure'))
  expect(measures).toHaveAttribute('href', '#/reglages/profil/mensurations')
  const photos = screen.getByRole('link', { name: /^Photos/ })
  await vi.waitFor(() => expect(photos).toHaveTextContent('Aucune photo'))
  expect(photos).toHaveAttribute('href', '#/reglages/profil/photos')
})

test('lignes Mensurations et Photos : dernière fiche, nombre de dates', async () => {
  await saveMeasurement('2026-11-01', { bras: 35 })
  await saveMeasurement('2026-12-12', { bras: 36 })
  await putPhoto('2026-12-01', 'face', { data: 'a', thumb: 'a' })
  await putPhoto('2026-12-01', 'dos', { data: 'b', thumb: 'b' })
  await putPhoto('2026-12-12', 'face', { data: 'c', thumb: 'c' })
  render(<ProfilePage />)
  await vi.waitFor(() => expect(screen.getByRole('link', { name: /^Mensurations/ })).toHaveTextContent('12 déc. 2026'))
  await vi.waitFor(() => expect(screen.getByRole('link', { name: /^Photos/ })).toHaveTextContent('2 dates'))
})

const WATER = 'Eau par jour (L, facultatif)'

test('eau par jour : enregistrée avec le profil, vidée → retirée', async () => {
  render(<ProfilePage />)
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Recalculer mes cibles' })).toBeEnabled())
  await fillProfile()
  await userEvent.type(screen.getByLabelText(WATER), '3,2')
  await userEvent.tab()
  await vi.waitFor(async () => expect((await db.profile.get('me'))?.waterMl).toBe(3200))
  await userEvent.clear(screen.getByLabelText(WATER))
  await userEvent.tab()
  await vi.waitFor(async () => expect(await db.profile.get('me')).not.toHaveProperty('waterMl'))
})

test.each(['0,2', '11', 'abc'])('eau par jour « %s » : refusée et signalée, le reste du profil s’enregistre', async (text) => {
  await db.profile.put({
    id: 'me', sex: 'male', birthDate: '2001-06-15', heightCm: 180, activity: 'moderate',
    surplusKcal: 300, proteinGPerKg: 2, fatPct: 25, targets: null, manualTargets: false, waterMl: 2000,
  })
  render(<ProfilePage />)
  await screen.findByDisplayValue('180')
  const water = screen.getByLabelText(WATER)
  expect(water).toHaveValue('2')
  await userEvent.clear(water)
  await userEvent.type(water, text)
  await userEvent.clear(screen.getByLabelText('Taille (cm)'))
  await userEvent.type(screen.getByLabelText('Taille (cm)'), '181')
  await userEvent.tab()
  await vi.waitFor(async () => expect(await db.profile.get('me')).toMatchObject({ heightCm: 181, waterMl: 2000 }))
  expect(screen.getByRole('alert')).toHaveTextContent('Eau par jour : de 0,5 à 10 L, ou laisse vide.')
  expect(water).toHaveAttribute('aria-invalid', 'true')
})

test('eau par jour en cours de frappe : pas d’erreur avant de quitter le champ', async () => {
  render(<ProfilePage />)
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Recalculer mes cibles' })).toBeEnabled())
  await userEvent.type(screen.getByLabelText(WATER), '0')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  await userEvent.type(screen.getByLabelText(WATER), ',5')
  await userEvent.tab()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('eau par jour refusée : Recalculer calcule quand même les cibles et garde l’eau enregistrée', async () => {
  await db.weighIns.add({ id: 'w', date: '2026-12-01', kg: 75 })
  await db.profile.put({
    id: 'me', sex: 'male', birthDate: '2001-06-15', heightCm: 180, activity: 'moderate',
    surplusKcal: 300, proteinGPerKg: 2, fatPct: 25, targets: null, manualTargets: false, waterMl: 2000,
  })
  render(<ProfilePage />)
  await screen.findByDisplayValue('180')
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Recalculer mes cibles' })).toBeEnabled())
  await userEvent.clear(screen.getByLabelText(WATER))
  await userEvent.type(screen.getByLabelText(WATER), '2000')
  await userEvent.click(screen.getByRole('button', { name: 'Recalculer mes cibles' }))
  expect(await screen.findByText('Cibles mises à jour.')).toBeInTheDocument()
  expect(await db.profile.get('me')).toMatchObject({ waterMl: 2000, targets: { kcal: expect.any(Number) } })
})

test('eau par jour déjà saisie : affichée en litres', async () => {
  await db.profile.put({
    id: 'me', sex: 'male', birthDate: '2001-06-15', heightCm: 180, activity: 'moderate',
    surplusKcal: 300, proteinGPerKg: 2, fatPct: 25, targets: null, manualTargets: false, waterMl: 2750,
  })
  render(<ProfilePage />)
  expect(await screen.findByDisplayValue('2,75')).toBeInTheDocument()
})
