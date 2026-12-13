import { render, screen } from '@testing-library/react'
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

test.each(['0,2', '11', 'abc'])('eau par jour « %s » : refusée, la valeur enregistrée ne change pas', async (text) => {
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
  await new Promise((r) => setTimeout(r, 50))
  expect(await db.profile.get('me')).toMatchObject({ heightCm: 180, waterMl: 2000 })
})

test('eau par jour déjà saisie : affichée en litres', async () => {
  await db.profile.put({
    id: 'me', sex: 'male', birthDate: '2001-06-15', heightCm: 180, activity: 'moderate',
    surplusKcal: 300, proteinGPerKg: 2, fatPct: 25, targets: null, manualTargets: false, waterMl: 2750,
  })
  render(<ProfilePage />)
  expect(await screen.findByDisplayValue('2,75')).toBeInTheDocument()
})
