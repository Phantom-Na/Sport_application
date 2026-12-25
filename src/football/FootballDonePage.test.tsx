import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { Football } from '../db/types'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { match, training } from './testFootball'

beforeEach(async () => {
  await resetDb()
  history.replaceState(null, '')
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const region = (name: string) => plain(screen.getByRole('region', { name }))
const open = async (list: Football[], query: string) => {
  await db.football.bulkAdd(list)
  location.hash = `#/programme/football/fin?${query}`
  render(<Routed />)
  return screen.findByRole('heading', { level: 1 })
}

test('un match juste enregistré : le score, les chiffres, l’expérience ligne par ligne, l’échelon et la semaine', async () => {
  const list = [training(8), training(22), match(24, 3, 1, 2, 1, { id: 'm', feeling: 'dur' })]
  expect(await open(list, 'id=m&nouveau=1&retour=%2Faujourdhui')).toHaveTextContent('Match enregistré')
  expect(plain(screen.getByRole('group', { name: 'Ton match' }))).toBe('3 – 1gagné90min2buts1passe')
  expect(screen.getByText('Ressenti : dur')).toBeInTheDocument()
  expect(region('Expérience gagnée')).toBe('Gagné aujourd’hui+230 XPMatch joué+1002 buts+201 passe décisive+10Objectif de la semaine : 2 séances+100')
  expect(screen.getByText('430 XP · encore 70 XP avant Départemental 4')).toBeInTheDocument()
  // Le chiffre d'une division ne passe pas seul à la ligne.
  expect(document.body.textContent).toContain('avant Départemental\u00a04')
  expect(region('Ta semaine')).toBe('2 séances sur 2 cette semaineBonus de la semaine gagné (+100 XP)')
  expect(screen.queryByRole('dialog')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Terminer' }))
  expect(location.hash).toBe('#/aujourdhui')
})

test('un entraînement plus tard : son jour, le temps de jeu seul, la semaine d’alors avec l’objectif d’alors', async () => {
  await db.programSettings.put({ key: 'weeklyFootball', value: 5 })
  expect(await open([training(9, { id: 't', weeklyGoal: 1 }), training(22)], 'id=t')).toHaveTextContent('Entraînement du 9 décembre')
  expect(plain(screen.getByRole('group', { name: 'Ton entraînement' }))).toBe('75min')
  expect(region('Expérience gagnée')).toBe('Gagné le 9 décembre+200 XPEntraînement fait+100Objectif de la semaine : 1 séance+100')
  expect(region('Ta semaine')).toBe('1 séance sur 1 cette semaine-làBonus de la semaine gagné (+100 XP)')
  expect(screen.getByRole('link', { name: 'Modifier' })).toHaveAttribute('href', '#/programme/football/noter?id=t&retour=%2Fprogramme%2Ffootball')
})

test('deuxième séance du jour : la phrase qui dit pourquoi les 100 XP manquent', async () => {
  const first = training(24, { time: '09:00' })
  await open([first, match(24, 1, 0, 1, 0, { id: 'm' }), training(24, { id: 't', time: '17:00' })], 'id=m')
  expect(region('Expérience gagnée')).toBe('Gagné aujourd’hui+10 XPUne séance est déjà comptée ce jour-là : celle-ci ne rapporte pas les 100 XP, mais tes buts et tes passes comptent.1 but+10')
})

test('deuxième séance du jour, un entraînement : rien d’autre à compter', async () => {
  await open([training(24, { time: '09:00' }), training(24, { id: 't' })], 'id=t')
  expect(region('Expérience gagnée')).toBe('Gagné aujourd’hui+0 XPUne séance est déjà comptée ce jour-là : celle-ci ne rapporte pas les 100 XP.')
})

test('deuxième séance du jour, un match sans but ni passe : on n’en parle pas', async () => {
  await open([training(24, { time: '09:00' }), match(24, 0, 0, 0, 0, { id: 'm' })], 'id=m')
  expect(region('Expérience gagnée')).toBe('Gagné aujourd’hui+0 XPUne séance est déjà comptée ce jour-là : celle-ci ne rapporte pas les 100 XP.')
})

describe('nouvel échelon', () => {
  const before = [training(8), training(10), training(15)]

  test('la fête, une seule fois', async () => {
    await open([...before, match(24, 2, 1, 0, 0, { id: 'm' })], 'id=m&nouveau=1')
    const party = screen.getByRole('dialog', { name: 'Nouvel échelon !' })
    expect(party.textContent).toContain('Départemental\u00a03, dans')
    expect(plain(party)).toContain('Départemental 4Échelon 3 sur 15Tu as passé le cap des 500 XP.Prochain échelon : Départemental 3, dans 500 XP.')
    await userEvent.click(within(party).getByRole('button', { name: 'Continuer' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Terminer' }))
    await screen.findByRole('heading', { level: 1, name: 'Football' })
    history.back()
    expect(await screen.findByRole('heading', { level: 1, name: 'Match enregistré' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('pas pour une séance de plus dans la même division', async () => {
    await open([...before, match(13, 2, 1, 0, 0), match(24, 2, 1, 0, 0, { id: 'm' })], 'id=m&nouveau=1')
    expect(screen.getByRole('heading', { level: 1, name: 'Match enregistré' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('pas quand on rouvre la séance, ni pour l’expérience des autres sports', async () => {
    await open([...before, match(24, 2, 1, 0, 0, { id: 'm' })], 'id=m')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

test('retour en arrière sur une séance supprimée : on revient d’où l’on venait', async () => {
  location.hash = '#/programme/football/fin?id=xyz'
  render(<Routed />)
  expect(await screen.findByRole('heading', { level: 1, name: 'Football' })).toBeInTheDocument()
  await waitFor(() => expect(location.hash).toBe('#/programme/football'))
})
