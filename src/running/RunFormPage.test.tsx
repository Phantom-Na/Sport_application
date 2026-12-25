import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { run } from './testRuns'

const at = (hour: number, minute = 0) => vi.setSystemTime(new Date(2026, 11, 24, hour, minute))

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const open = (query = '') => {
  location.hash = `#/programme/course/noter${query}`
  render(<Routed />)
}
const field = (name: string) => screen.getByLabelText(name)
const save = () => screen.getByRole('button', { name: 'Enregistrer' })
const pace = () => screen.getByRole('status', { name: 'Ton allure' }).textContent!.replace(/\u00a0/g, ' ')
const type = async (km: string, min: string, s = '') => {
  await userEvent.type(field('Distance en kilomètres'), km)
  await userEvent.type(field('Minutes'), min)
  if (s) await userEvent.type(field('Secondes'), s)
}

test('8 km en 43:12 : l’allure se calcule, la course s’enregistre et son bilan s’ouvre à la place du formulaire', async () => {
  open()
  expect(screen.getByRole('heading', { level: 1, name: 'Noter une course' })).toBeInTheDocument()
  expect(pace()).toContain('—')
  expect(save()).toBeDisabled()
  await type('8', '43', '12')
  expect(pace()).toContain('5:24 /km')
  expect(field('Départ')).toHaveValue('17:16')
  await userEvent.click(screen.getByRole('button', { name: 'Normal' }))
  const steps = history.length
  await userEvent.click(save())
  expect(await screen.findByRole('heading', { level: 1, name: 'Course enregistrée' })).toBeInTheDocument()
  expect(history.length).toBe(steps)
  const [saved] = await db.runs.toArray()
  expect(saved).toEqual({ id: saved.id, date: '2026-12-24', time: '17:16', meters: 8000, seconds: 2592, feeling: 'normal', weeklyGoalKm: 10 })
  expect(location.hash).toBe(`#/programme/course/fin?id=${saved.id}&nouveau=1&retour=%2Fprogramme%2Fcourse`)
})

test('virgule, heures, sans ressenti : le second toucher le retire', async () => {
  open()
  await userEvent.type(field('Heures'), '1')
  await type('10,55', '5')
  const hard = screen.getByRole('button', { name: 'Dur' })
  await userEvent.click(hard)
  expect(hard).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(hard)
  expect(hard).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(save())
  await waitFor(async () => expect(await db.runs.toArray()).toHaveLength(1))
  const [saved] = await db.runs.toArray()
  expect(saved).toMatchObject({ meters: 10550, seconds: 3900 })
  expect(saved).not.toHaveProperty('feeling')
})

test('un double toucher sur « Enregistrer » ne note qu’une course', async () => {
  open()
  await type('8', '43')
  await userEvent.dblClick(save())
  await screen.findByRole('heading', { level: 1, name: 'Course enregistrée' })
  expect(await db.runs.count()).toBe(1)
})

test('éteint tant que la distance ou la durée manque ou ne se lit pas', async () => {
  open()
  await userEvent.type(field('Distance en kilomètres'), '8')
  expect(save()).toBeDisabled()
  await userEvent.type(field('Minutes'), 'abc')
  expect(save()).toBeDisabled()
  await userEvent.clear(field('Minutes'))
  await userEvent.type(field('Minutes'), '43')
  expect(save()).toBeEnabled()
  await userEvent.clear(field('Distance en kilomètres'))
  expect(save()).toBeDisabled()
})

describe('faute de frappe', () => {
  const PROBLEM = 'Cette allure semble impossible. Vérifie la distance et la durée.'

  test('la phrase attend la fin de la frappe, le bouton reste éteint', async () => {
    open()
    await type('0,8', '43')
    expect(save()).toBeDisabled()
    expect(screen.queryByText(PROBLEM)).toBeNull()
    await userEvent.click(screen.getByRole('heading', { level: 1 }))
    expect(screen.getByText(PROBLEM)).toBeInTheDocument()
    expect(save()).toBeDisabled()
  })

  test('départ dans le futur', async () => {
    open('?d=2026-12-25')
    await type('8', '43')
    await userEvent.click(screen.getByRole('heading', { level: 1 }))
    expect(screen.getByText('Le départ est dans le futur.')).toBeInTheDocument()
    expect(save()).toBeDisabled()
  })
})

describe('jour et heure du départ', () => {
  test('après minuit, une course commencée la veille est de la veille', async () => {
    at(0, 20)
    open()
    await type('8', '43')
    expect(field('Date')).toHaveValue('2026-12-23')
    expect(field('Départ')).toHaveValue('23:37')
  })

  test('noter depuis un autre jour du Journal : ce jour-là, à 12:00, puis l’heure choisie', async () => {
    open('?d=2026-12-20&retour=%2Faujourdhui%3Fd%3D2026-12-20')
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/aujourdhui?d=2026-12-20')
    expect(field('Date')).toHaveValue('2026-12-20')
    expect(field('Départ')).toHaveValue('12:00')
    await type('5', '30')
    await userEvent.clear(field('Départ'))
    await userEvent.type(field('Départ'), '09:15')
    await userEvent.click(save())
    await waitFor(async () => expect((await db.runs.toArray())[0]).toMatchObject({ date: '2026-12-20', time: '09:15' }))
    expect(location.hash).toContain('retour=%2Faujourdhui%3Fd%3D2026-12-20')
  })

  test('formulaire oublié puis repris le lendemain : le départ affiché ne bouge pas', async () => {
    open()
    await type('8', '43')
    expect(field('Départ')).toHaveValue('17:17')
    vi.setSystemTime(new Date(2026, 11, 25, 8, 30))
    await userEvent.click(screen.getByRole('button', { name: 'Normal' }))
    expect(field('Date')).toHaveValue('2026-12-24')
    expect(field('Départ')).toHaveValue('17:17')
    await userEvent.click(save())
    await waitFor(async () => expect((await db.runs.toArray())[0]).toMatchObject({ date: '2026-12-24', time: '17:17' }))
  })

  test('durée corrigée plus tard : le départ repart de l’heure qu’il est', async () => {
    open()
    await type('8', '4')
    at(18, 30)
    await userEvent.type(field('Minutes'), '3')
    expect(field('Départ')).toHaveValue('17:47')
  })

  test('heure ou date effacée : bouton éteint', async () => {
    open()
    await type('5', '30')
    await userEvent.clear(field('Départ'))
    expect(save()).toBeDisabled()
  })
})

describe('corriger une course', () => {
  const old = run(22, 5.2, 4000, { id: 'old', feeling: 'facile', weeklyGoalKm: 15 })
  beforeEach(async () => {
    await db.runs.add(old)
  })

  test('préremplie, puis enregistrée à la même place', async () => {
    open('?id=old')
    expect(await screen.findByRole('heading', { level: 1, name: 'Modifier la course' })).toBeInTheDocument()
    expect(field('Distance en kilomètres')).toHaveValue('5,2')
    expect([field('Heures'), field('Minutes'), field('Secondes')].map((i) => (i as HTMLInputElement).value)).toEqual(['1', '6', '40'])
    expect(field('Date')).toHaveValue('2026-12-22')
    expect(field('Départ')).toHaveValue('17:10')
    expect(screen.getByRole('button', { name: 'Facile' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.clear(field('Distance en kilomètres'))
    await userEvent.type(field('Distance en kilomètres'), '10')
    await userEvent.click(save())
    await waitFor(async () => expect(await db.runs.toArray()).toEqual([{ ...old, meters: 10000 }]))
    await waitFor(() => expect(location.hash).toBe('#/programme/course/fin?id=old&retour=%2Fprogramme%2Fcourse'))
  })

  test('supprimer demande une confirmation, puis revient d’où l’on vient', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    open('?id=old&retour=%2Faujourdhui%3Fd%3D2026-12-22')
    const remove = await screen.findByRole('button', { name: 'Supprimer cette course' })
    await userEvent.click(remove)
    expect(confirm.mock.calls[0][0]!.replace(/\u00a0/g, ' ')).toBe('Supprimer la course de 5,2 km du mardi 22 décembre ?')
    expect(await db.runs.count()).toBe(1)
    await userEvent.click(remove)
    await waitFor(async () => expect(await db.runs.count()).toBe(0))
    await waitFor(() => expect(location.hash).toBe('#/aujourdhui?d=2026-12-22'))
    confirm.mockRestore()
  })

  test('course inconnue', async () => {
    open('?id=xyz')
    expect(await screen.findByText('Course introuvable.')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Course à pied' })).toHaveAttribute('href', '#/programme/course')
  })
})
