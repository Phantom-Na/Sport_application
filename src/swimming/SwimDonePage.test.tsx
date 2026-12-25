import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { Swim } from '../db/types'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { swim } from './testSwims'

beforeEach(async () => {
  await resetDb()
  history.replaceState(null, '')
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const region = (name: string) => plain(screen.getByRole('region', { name }))
const open = async (swims: Swim[], query: string) => {
  await db.swims.bulkAdd(swims)
  location.hash = `#/programme/natation/fin?${query}`
  render(<Routed />)
  return screen.findByRole('heading', { level: 1 })
}

test('juste enregistrée : les chiffres, la traversée, les records et la semaine, sans XP', async () => {
  await db.programSettings.put({ key: 'weeklySwimKm', value: 4 })
  const swims = [swim(12, 2000, 2600), swim(22, 1500, 1980), swim(24, 1800, 2304, { id: 'n', feeling: 'normal' })]
  expect(await open(swims, 'id=n&nouveau=1&retour=%2Faujourdhui')).toHaveTextContent('Séance enregistrée')
  expect(plain(screen.getByRole('group', { name: 'Ta séance' }))).toBe('1 800m38:24durée2:08aux 100 m')
  expect(screen.getByText('Ressenti : normal')).toBeInTheDocument()
  // 5 300 − 2 500 = 2 800 m sur les Dardanelles.
  expect(region('Ta traversée')).toContain('Tu traverses · 2 sur 12DardanellesEncore 1,7 km')
  expect(screen.getByRole('img', { name: '2,8 km nagés sur 4,5 km' })).toBeInTheDocument()
  expect(within(screen.getByRole('list', { name: 'Records battus' })).getAllByRole('listitem').map(plain)).toEqual(['Plus rapide2:08 /100 mavant : 2:10 /100 m'])
  expect(region('Ta semaine')).toContain('3,3 km sur 4 cette semaine')
  expect(region('Ta semaine')).toContain('Encore 700 m pour ton objectif')
  expect(document.body.textContent).not.toMatch(/XP/)
  expect(screen.queryByRole('dialog')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Terminer' }))
  expect(location.hash).toBe('#/aujourdhui')
})

test('une traversée finie : la fête, une seule fois, puis la suivante', async () => {
  await open([swim(20, 1500, 1980), swim(24, 1800, 2304, { id: 'n' })], 'id=n&nouveau=1')
  const party = screen.getByRole('dialog', { name: 'Traversée réussie !' })
  expect(plain(party)).toContain('Alcatraz2,5 km · 1 traversée sur 12Tu l’as nagée en 2 séances.Prochaine traversée : Dardanelles, 4,5 km.')
  await userEvent.click(within(party).getByRole('button', { name: 'Continuer' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(region('Ta traversée')).toContain('Dardanelles')
  await userEvent.click(screen.getByRole('button', { name: 'Terminer' }))
  await screen.findByRole('heading', { level: 1, name: 'Natation' })
  history.back()
  expect(await screen.findByRole('heading', { level: 1, name: 'Séance enregistrée' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('un bilan sans fête n’en gagne pas une plus tard, quand une autre séance finit la traversée', async () => {
  await open([swim(22, 1600, 2100, { id: 'a' })], 'id=a&nouveau=1')
  expect(screen.queryByRole('dialog')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Terminer' }))
  await screen.findByRole('heading', { level: 1, name: 'Natation' })
  await db.swims.add(swim(24, 1000, 1300))
  history.back()
  await screen.findByRole('heading', { level: 1, name: 'Séance enregistrée' })
  await waitFor(() => expect(region('Ta traversée')).toContain('Dardanelles'))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('deux traversées d’un coup', async () => {
  await open([swim(24, 7000, 9000, { id: 'n' })], 'id=n&nouveau=1')
  expect(plain(screen.getByRole('dialog', { name: '2 traversées réussies !' }))).toContain('Dardanelles4,5 km · 2 traversées sur 12Tu l’as nagée en une séance.')
})

test('les douze finies : plus rien à traverser, et pas de treizième', async () => {
  const swims = Array.from({ length: 10 }, (_, i) => swim(i + 1, 30_000, 36_000, i === 9 ? { id: 'n' } : {}))
  await open(swims, 'id=n&nouveau=1')
  expect(plain(screen.getByRole('dialog', { name: 'Traversée réussie !' }))).toContain('Lac Léman70 km · 12 traversées sur 12')
  expect(screen.getByRole('dialog').textContent).toContain('C’est la plus longue de toutes. Bravo !')
  expect(region('Ta traversée')).toContain('Les 12 traversées sont faites')
})

test('séance ancienne : le jour, sans fête, et « Modifier »', async () => {
  expect(await open([swim(10, 2500, 3300, { id: 'n' })], 'id=n')).toHaveTextContent('Séance du 10 décembre')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('link', { name: 'Modifier' })).toHaveAttribute('href', '#/programme/natation/noter?id=n&retour=%2Fprogramme%2Fnatation')
})

test('séance supprimée : retour à la natation', async () => {
  location.hash = '#/programme/natation/fin?id=xyz'
  render(<Routed />)
  expect(await screen.findByRole('heading', { level: 1, name: 'Natation' })).toBeInTheDocument()
})
