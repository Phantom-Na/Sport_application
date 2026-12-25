import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { match, training } from './testFootball'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const LIST = 'Tes matchs et entraînements'
const rows = () => within(screen.getByRole('list', { name: LIST })).getAllByRole('listitem').map(plain)
const season = () => plain(screen.getByRole('group', { name: 'Ta saison' }))
const open = async () => {
  location.hash = '#/programme/football'
  render(<Routed />)
  return screen.findByRole('region', { name: 'Ta semaine' })
}

test('vide : la semaine à zéro, le premier échelon, une saison à zéro, aucune séance', async () => {
  const week = await open()
  expect(screen.getByRole('heading', { level: 1, name: 'Football' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme')
  expect(plain(week)).toContain('0 séance sur 2 cette semaineMatch ou entraînement : encore 2 pour ton objectif (+100 XP)Objectif : 2 séances par semaine')
  expect(screen.getByRole('link', { name: '+ Noter un match ou un entraînement' })).toHaveAttribute('href', '#/programme/football/noter')
  const rank = screen.getByRole('link', { name: /^Départemental 3/ })
  expect(rank).toHaveAttribute('href', '#/programme/echelon?sport=football')
  expect(plain(rank)).toContain('0 XP · prochain à 400')
  expect(screen.getByRole('heading', { name: 'Ta saison 2026-2027' })).toBeInTheDocument()
  expect(season()).toBe('0match0victoire0but0passe')
  expect(screen.getByText('Aucun match ni entraînement pour l’instant.')).toBeInTheDocument()
})

test('l’objectif se règle de 1 à 7, sans toucher à celui de la musculation', async () => {
  const week = await open()
  await userEvent.click(screen.getByRole('button', { name: 'Baisser l’objectif' }))
  await waitFor(() => expect(plain(week)).toContain('Objectif : 1 séance par semaine'))
  expect(screen.getByRole('button', { name: 'Baisser l’objectif' })).toBeDisabled()
  expect(await db.programSettings.toArray()).toEqual([{ key: 'weeklyFootball', value: 1 }])
})

test('semaine, échelon, saison et liste, la plus récente d’abord', async () => {
  await db.football.bulkAdd([
    training(24, { id: 'last', feeling: 'normal' }),
    match(20, 3, 1, 1, 1, { feeling: 'dur' }),
    training(20, { time: '19:00' }),
    match(13, 2, 2, 1, 0),
    match('2026-06-14', 0, 5),
  ])
  const week = await open()
  expect(plain(week)).toContain('1 séance sur 2 cette semaine')
  expect(plain(screen.getByRole('link', { name: /^Départemental 2/ }))).toContain('430 XP · prochain à 1 000')
  expect(season()).toBe('2matchs1victoire2buts1passe')
  expect(rows()).toEqual([
    'Aujourd’huinormalEntraînement75 min · +100 XP',
    // Deuxième séance du 20 : elle ne rapporte rien.
    'Dimanche 20 déc.Entraînement75 min',
    'Dimanche 20 déc.durGagné 3 – 190 min · 1 but, 1 passe',
    'Dimanche 13 déc.Nul 2 – 290 min · 1 but',
    'Dimanche 14 juinPerdu 0 – 590 min',
  ])
  expect(within(screen.getByRole('list', { name: LIST })).getAllByRole('link')[0]).toHaveAttribute('href', '#/programme/football/fin?id=last&retour=%2Fprogramme%2Ffootball')
})

test('plus de dix séances : les autres attendent', async () => {
  await db.football.bulkAdd(Array.from({ length: 12 }, (_, i) => training(i + 1)))
  await open()
  expect(rows()).toHaveLength(10)
  await userEvent.click(screen.getByRole('button', { name: 'Voir tous les matchs et entraînements (12)' }))
  expect(rows()).toHaveLength(12)
})

test('appli gardée ouverte jusqu’au 1er juillet : la saison repart de zéro, la liste et l’échelon restent', async () => {
  await db.football.bulkAdd([training(8), training(10), match(13, 2, 0, 1)])
  await open()
  expect(season()).toBe('1match1victoire1but0passe')
  vi.setSystemTime(new Date(2027, 6, 1, 9))
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  expect(screen.getByRole('heading', { name: 'Ta saison 2027-2028' })).toBeInTheDocument()
  expect(season()).toBe('0match0victoire0but0passe')
  expect(rows()).toHaveLength(3)
  expect(screen.getByRole('link', { name: /^Départemental 2/ })).toBeInTheDocument()
})
