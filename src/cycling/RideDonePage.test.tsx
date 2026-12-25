import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { Ride } from '../db/types'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { ride } from './testRides'

beforeEach(async () => {
  await resetDb()
  // La fête déjà vue se retient avec la page de l'historique.
  history.replaceState(null, '')
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const open = async (rides: Ride[], query: string) => {
  await db.rides.bulkAdd(rides)
  location.hash = `#/programme/velo/fin?${query}`
  render(<Routed />)
  return screen.findByRole('heading', { level: 1 })
}

test('juste enregistrée : les quatre chiffres, les mètres, la montée, les records et la semaine', async () => {
  await db.programSettings.put({ key: 'weeklyRideKm', value: 80 })
  const rides = [ride(18, 60, 10_800, 1700, { weeklyGoalKm: 80 }), ride(22, 19, 3120, 90, { weeklyGoalKm: 80 }), ride(24, 42.5, 6510, 520, { id: 'v', weeklyGoalKm: 80, feeling: 'normal' })]
  expect(await open(rides, 'id=v&nouveau=1&retour=%2Faujourdhui')).toHaveTextContent('Sortie enregistrée')
  expect(plain(screen.getByRole('group', { name: 'Ta sortie' }))).toBe('42,5km1:48:30durée23,5km/h520m grimpés')
  expect(screen.getByText('Ressenti : normal')).toBeInTheDocument()
  expect(plain(screen.getByRole('region', { name: 'Mètres grimpés' }))).toBe('Grimpé aujourd’hui+520 m')
  // 1 700 + 90 + 520 = 2 310 ; moins Montmartre et le puy de Dôme (1 595) : 715 m sur le Ventoux.
  const up = screen.getByRole('region', { name: 'Ta montée' })
  expect(plain(up)).toContain('Tu gravis · 3 sur 12Mont VentouxEncore 1 195 m')
  expect(within(up).getByRole('img', { name: '715 m grimpés sur 1 910 m' })).toBeInTheDocument()
  expect(within(screen.getByRole('list', { name: 'Records battus' })).getAllByRole('listitem').map(plain)).toEqual(['Plus rapide23,5 km/havant : 21,9 km/h'])
  const week = plain(screen.getByRole('region', { name: 'Ta semaine' }))
  expect(week).toContain('61,5 km sur 80 cette semaine')
  expect(week).toContain('Encore 18,5 km pour ton objectif')
  expect(document.body.textContent).not.toMatch(/XP/)
  expect(screen.queryByRole('dialog')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Terminer' }))
  expect(location.hash).toBe('#/aujourdhui')
})

test('mille mètres et plus : écrits pareil partout', async () => {
  await open([ride(24, 142.5, 21_600, 4020, { id: 'v' })], 'id=v')
  expect(plain(screen.getByRole('group', { name: 'Ta sortie' }))).toContain('4 020m grimpés')
})

test('sans dénivelé : trois chiffres, et une phrase plutôt que des mètres', async () => {
  await open([ride(24, 20, 3600, undefined, { id: 'v' })], 'id=v&nouveau=1')
  expect(plain(screen.getByRole('group', { name: 'Ta sortie' }))).toBe('20km1:00:00durée20km/h')
  expect(screen.queryByRole('region', { name: 'Mètres grimpés' })).toBeNull()
  expect(screen.getByText('Sans dénivelé, cette sortie compte pour tes kilomètres mais ne te fait pas monter.')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: '0 m grimpés sur 130 m' })).toBeInTheDocument()
})

test('un sommet franchi : la fête, une seule fois', async () => {
  const rides = [ride(20, 60, 10_800, 1595), ride(22, 60, 10_800, 1500), ride(24, 42.5, 6510, 520, { id: 'v' })]
  await open(rides, 'id=v&nouveau=1')
  const party = screen.getByRole('dialog', { name: 'Sommet atteint !' })
  expect(plain(party)).toContain('Mont Ventoux1 910 m · 3 sommets sur 12')
  expect(party.textContent).toContain('3\u00a0sommets sur 12')
  expect(party.textContent).toContain('2\u00a0sorties')
  expect(plain(party)).toContain('Tu l’as gravi en 2 sorties.Prochain sommet : Canigou, 2 784 m.')
  await userEvent.click(within(party).getByRole('button', { name: 'Continuer' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(plain(screen.getByRole('region', { name: 'Ta montée' }))).toContain('Canigou')
  // Revenir en arrière sur ce bilan ne la rejoue pas.
  await userEvent.click(screen.getByRole('button', { name: 'Terminer' }))
  await screen.findByRole('heading', { level: 1, name: 'Vélo' })
  history.back()
  expect(await screen.findByRole('heading', { level: 1, name: 'Sortie enregistrée' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('deux sommets d’un coup : le plus haut, et le compte', async () => {
  await open([ride(24, 80, 18_000, 2000, { id: 'v' })], 'id=v&nouveau=1')
  const party = plain(screen.getByRole('dialog', { name: '2 sommets atteints !' }))
  expect(party).toContain('Puy de Dôme1 465 m · 2 sommets sur 12')
  expect(party).toContain('Tu l’as gravi en une sortie.')
})

test('l’Everest : le dernier, sans sommet suivant', async () => {
  const rides = [...Array.from({ length: 11 }, (_, i) => ride(i + 1, 100, 25_200, 5000)), ride(24, 60, 10_800, 855, { id: 'v' })]
  await open(rides, 'id=v&nouveau=1')
  const party = plain(screen.getByRole('dialog', { name: 'Sommet atteint !' }))
  expect(party).toContain('Everest8 849 m · 12 sommets sur 12')
  expect(party).toContain('C’est le plus haut de tous. Bravo !')
  const up = screen.getByRole('region', { name: 'Ta montée' })
  expect(plain(up)).toContain('Everest')
  expect(plain(up)).toContain('Les 12 sommets sont gravis')
})

test('rouverte plus tard : son jour, sans fête, avec l’objectif de sa semaine', async () => {
  const title = await open([ride(8, 80, 18_000, 2000, { id: 'v', weeklyGoalKm: 60 })], 'id=v&retour=%2Fprogramme%2Fvelo')
  expect(title).toHaveTextContent('Sortie du 8 décembre')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByText('Bravo !')).toBeNull()
  expect(plain(screen.getByRole('region', { name: 'Mètres grimpés' }))).toBe('Grimpé le 8 décembre+2 000 m')
  const week = plain(screen.getByRole('region', { name: 'Ta semaine' }))
  expect(week).toContain('80 km sur 60 cette semaine-là')
  expect(week).toContain('Objectif de la semaine atteint')
  expect(screen.getByRole('link', { name: 'Modifier' })).toHaveAttribute('href', '#/programme/velo/noter?id=v&retour=%2Fprogramme%2Fvelo')
})

test('sortie supprimée : retour d’où l’on venait', async () => {
  expect(await open([], 'id=xyz&retour=%2Fprogramme%2Fvelo')).toHaveTextContent('Vélo')
  expect(location.hash).toBe('#/programme/velo')
})
