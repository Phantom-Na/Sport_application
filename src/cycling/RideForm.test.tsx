import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { ride } from './testRides'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const open = (query = '') => {
  location.hash = `#/programme/velo/noter${query}`
  render(<Routed />)
}
const field = (name: string) => screen.getByLabelText(name)
const climb = () => field('Dénivelé positif en mètres')
const save = () => screen.getByRole('button', { name: 'Enregistrer' })
const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const type = async (km: string, h: string, min: string) => {
  await userEvent.type(field('Distance en kilomètres'), km)
  await userEvent.type(field('Heures'), h)
  await userEvent.type(field('Minutes'), min)
}

test('42,5 km en 1 h 48 min 30 avec 520 m : la vitesse se calcule, la sortie s’enregistre et son bilan s’ouvre', async () => {
  open()
  expect(screen.getByRole('heading', { level: 1, name: 'Noter une sortie' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/velo')
  await type('42,5', '1', '48')
  await userEvent.type(field('Secondes'), '30')
  expect(plain(screen.getByRole('status', { name: 'Ta vitesse moyenne' }))).toContain('23,5 km/h')
  await userEvent.type(climb(), '520')
  await userEvent.click(save())
  expect(await screen.findByRole('heading', { level: 1, name: 'Sortie enregistrée' })).toBeInTheDocument()
  const [saved] = await db.rides.toArray()
  expect(saved).toEqual({ id: saved.id, date: '2026-12-24', time: '16:11', meters: 42_500, seconds: 6510, climb: 520, weeklyGoalKm: 50 })
  expect(await db.runs.count()).toBe(0)
  expect(location.hash).toBe(`#/programme/velo/fin?id=${saved.id}&nouveau=1&retour=%2Fprogramme%2Fvelo`)
})

test.each(['', '0'])('dénivelé « %s » : la sortie s’enregistre sans', async (typed) => {
  open()
  await type('20', '1', '0')
  if (typed) await userEvent.type(climb(), typed)
  await userEvent.click(save())
  await waitFor(async () => expect(await db.rides.count()).toBe(1))
  expect((await db.rides.toArray())[0]).not.toHaveProperty('climb')
})

test.each([['1 200', 1200], ['1.200', 1200], ['1\u202f200', 1200], ['520,4', 520]])('dénivelé collé « %s » : %i m', async (typed, meters) => {
  open()
  await type('42,5', '1', '48')
  await userEvent.type(climb(), typed)
  await userEvent.click(save())
  await waitFor(async () => expect((await db.rides.toArray())[0]?.climb).toBe(meters))
})

test('dénivelé illisible ou impossible : bouton éteint, et la phrase qui dit pourquoi', async () => {
  open()
  await type('42,5', '1', '48')
  await userEvent.type(climb(), '520 m')
  expect(save()).toBeDisabled()
  expect(screen.queryByRole('alert')).toBeNull()
  await userEvent.tab()
  expect(screen.getByRole('alert').textContent!.replace(/\u00a0/g, ' ')).toBe('Écris le dénivelé en mètres, par exemple 520.')
  await userEvent.clear(climb())
  await userEvent.type(climb(), '5200')
  expect(save()).toBeDisabled()
  expect(screen.queryByRole('alert')).toBeNull()
  await userEvent.tab()
  expect(screen.getByRole('alert')).toHaveTextContent('Ce dénivelé semble impossible. Vérifie la distance et les mètres grimpés.')
  await userEvent.clear(climb())
  await userEvent.type(climb(), '520')
  expect(save()).toBeEnabled()
})

test('modifier : préremplie, le dénivelé retiré disparaît', async () => {
  await db.rides.add(ride(22, 42.5, 6510, 520, { id: 'v', feeling: 'dur' }))
  open('?id=v')
  expect(await screen.findByRole('heading', { level: 1, name: 'Modifier la sortie' })).toBeInTheDocument()
  expect([field('Distance en kilomètres'), climb(), field('Départ')].map((f) => (f as HTMLInputElement).value)).toEqual(['42,5', '520', '14:00'])
  await userEvent.clear(climb())
  await userEvent.click(save())
  expect(await screen.findByRole('heading', { level: 1, name: 'Sortie du 22 décembre' })).toBeInTheDocument()
  expect(await db.rides.toArray()).toEqual([ride(22, 42.5, 6510, undefined, { id: 'v', feeling: 'dur' })])
})

test('supprimer demande une confirmation, puis ramène au vélo', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  await db.rides.add(ride(22, 42.5, 6510, 520, { id: 'v' }))
  open('?id=v')
  await userEvent.click(await screen.findByRole('button', { name: 'Supprimer cette sortie' }))
  expect(confirm.mock.calls[0][0]!.replace(/\u00a0/g, ' ')).toBe('Supprimer la sortie de 42,5 km du mardi 22 décembre ?')
  await waitFor(() => expect(location.hash).toBe('#/programme/velo'))
  expect(await db.rides.count()).toBe(0)
})

test('sortie inconnue', async () => {
  open('?id=xyz')
  expect(await screen.findByText('Sortie introuvable.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Vélo' })).toHaveAttribute('href', '#/programme/velo')
})
