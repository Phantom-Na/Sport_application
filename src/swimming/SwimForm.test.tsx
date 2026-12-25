import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { swim } from './testSwims'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const open = (query = '') => {
  location.hash = `#/programme/natation/noter${query}`
  render(<Routed />)
}
const field = (name: string) => screen.getByLabelText(name)
const meters = () => field('Distance en mètres')
const save = () => screen.getByRole('button', { name: 'Enregistrer' })
const place = (name: string) => within(screen.getByRole('group', { name: 'Lieu' })).getByRole('button', { name })
const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const type = async (m: string, min: string, s = '') => {
  await userEvent.type(meters(), m)
  await userEvent.type(field('Minutes'), min)
  if (s) await userEvent.type(field('Secondes'), s)
}

test('1 800 m en 38 min 24 : l’allure se calcule, la séance s’enregistre et son bilan s’ouvre', async () => {
  open()
  expect(screen.getByRole('heading', { level: 1, name: 'Noter une séance' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/natation')
  expect(screen.queryByLabelText('Dénivelé positif en mètres')).toBeNull()
  await type('1800', '38', '24')
  expect(plain(screen.getByRole('status', { name: 'Ton allure' }))).toContain('2:08 /100 m')
  expect(place('Piscine')).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(save())
  expect(await screen.findByRole('heading', { level: 1, name: 'Séance enregistrée' })).toBeInTheDocument()
  const [saved] = await db.swims.toArray()
  expect(saved).toEqual({ id: saved.id, date: '2026-12-24', time: '17:21', meters: 1800, seconds: 2304, weeklyGoalKm: 3 })
  expect([await db.runs.count(), await db.rides.count()]).toEqual([0, 0])
  expect(location.hash).toBe(`#/programme/natation/fin?id=${saved.id}&nouveau=1&retour=%2Fprogramme%2Fnatation`)
})

test.each([['1 800', 1800], ['1.800', 1800], ['1\u202f800', 1800], ['825', 825]])('distance collée « %s » : %i m, au mètre près', async (typed, expected) => {
  open()
  await type(typed, '30')
  await userEvent.click(save())
  await waitFor(async () => expect((await db.swims.toArray())[0]?.meters).toBe(expected))
})

test.each(['18000', '180', '1,8'])('« %s » pour 1800 : refusé, et la phrase qui dit pourquoi', async (typed) => {
  open()
  await type(typed, '38', '24')
  await userEvent.tab()
  expect(screen.getByRole('alert')).toHaveTextContent('Cette allure semble impossible. Vérifie la distance et la durée.')
  expect(save()).toBeDisabled()
  await userEvent.clear(meters())
  await userEvent.type(meters(), '1800')
  expect(save()).toBeEnabled()
})

test('distance illisible : la phrase qui dit pourquoi, une fois la frappe finie', async () => {
  open()
  await type('1800 m', '38', '24')
  await userEvent.tab()
  expect(plain(screen.getByRole('alert'))).toBe('Écris la distance en mètres, par exemple 1 800.')
  expect(save()).toBeDisabled()
  await userEvent.clear(meters())
  await userEvent.tab()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('distance vide ou à zéro : rien à enregistrer', async () => {
  open()
  await userEvent.type(field('Minutes'), '30')
  expect(save()).toBeDisabled()
  await userEvent.type(meters(), '0')
  expect(save()).toBeDisabled()
  expect(plain(screen.getByRole('status', { name: 'Ton allure' }))).toContain('—')
})

test('« Mer ou lac » s’enregistre ; repasser en piscine l’enlève', async () => {
  open()
  await type('2000', '43')
  await userEvent.click(place('Mer ou lac'))
  expect([place('Piscine'), place('Mer ou lac')].map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
  await userEvent.click(save())
  await waitFor(async () => expect((await db.swims.toArray())[0]?.openWater).toBe(true))
  await userEvent.click(await screen.findByRole('link', { name: 'Modifier' }))
  await waitFor(() => expect(place('Mer ou lac')).toHaveAttribute('aria-pressed', 'true'))
  await userEvent.click(place('Piscine'))
  await userEvent.click(save())
  await waitFor(async () => expect((await db.swims.toArray())[0]).not.toHaveProperty('openWater'))
})

test('modifier : préremplie, puis supprimer après confirmation', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  await db.swims.add(swim(22, 1800, 2304, { id: 'n', feeling: 'dur' }))
  open('?id=n')
  expect(await screen.findByRole('heading', { level: 1, name: 'Modifier la séance' })).toBeInTheDocument()
  expect([meters(), field('Minutes'), field('Départ')].map((f) => (f as HTMLInputElement).value)).toEqual(['1800', '38', '12:15'])
  await userEvent.click(screen.getByRole('button', { name: 'Supprimer cette séance' }))
  expect(confirm.mock.calls[0][0]!.replace(/\u00a0/g, ' ')).toBe('Supprimer la séance de 1 800 m du mardi 22 décembre ?')
  await waitFor(() => expect(location.hash).toBe('#/programme/natation'))
  expect(await db.swims.count()).toBe(0)
})

test('séance inconnue', async () => {
  open('?id=xyz')
  expect(await screen.findByText('Séance introuvable.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Natation' })).toHaveAttribute('href', '#/programme/natation')
})
