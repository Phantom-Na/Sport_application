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

const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ').replace(/\u2060/g, '')
const region = (name: string) => plain(screen.getByRole('region', { name }))
const open = async (swims: Swim[], query: string) => {
  await db.swims.bulkAdd(swims)
  location.hash = `#/programme/natation/fin?${query}`
  render(<Routed />)
  return screen.findByRole('heading', { level: 1 })
}

test('juste enregistrée : les chiffres, l’expérience ligne par ligne, les records, l’échelon et la semaine', async () => {
  const swims = [swim(12, 2000, 2600), swim(22, 1500, 1980), swim(24, 1800, 2304, { id: 'n', feeling: 'normal' })]
  expect(await open(swims, 'id=n&nouveau=1&retour=%2Faujourdhui')).toHaveTextContent('Séance enregistrée')
  expect(plain(screen.getByRole('group', { name: 'Ta séance' }))).toBe('1 800m38:24durée2:08aux 100 m')
  expect(screen.getByText('Ressenti : normal')).toBeInTheDocument()
  expect(region('Expérience gagnée')).toBe('Gagné aujourd’hui+210 XPSéance terminée+1001 record battu+10Objectif de la semaine : 3 km+100')
  expect(within(screen.getByRole('list', { name: 'Records battus' })).getAllByRole('listitem').map(plain)).toEqual(['Plus rapide2:08 /100 mavant : 2:10 /100 m'])
  expect(document.body).toHaveTextContent('Ton échelon · 2 sur 12Poisson-clown410 XP · encore 590 XP avant Crabe')
  expect(region('Ta semaine')).toBe('3,3 km sur 3 cette semaineBonus de la semaine gagné (+100 XP)')
  // On ne parle plus de traversées.
  expect(document.body.textContent).not.toMatch(/travers/i)
})

test('objectif pas encore atteint : ce qui manque, en mètres sous un kilomètre', async () => {
  await db.programSettings.put({ key: 'weeklySwimKm', value: 4 })
  await open([swim(22, 1500, 1980, { weeklyGoalKm: 4 }), swim(24, 1800, 2304, { id: 'n', weeklyGoalKm: 4 })], 'id=n')
  expect(region('Ta semaine')).toBe('3,3 km sur 4 cette semaineEncore 700 m pour le bonus de la semaine (+100 XP)')
})

test('trop courte, ou deuxième du jour : la phrase qui dit pourquoi les 100 XP manquent', async () => {
  await open([swim(22, 1500, 1980, { time: '08:00' }), swim(22, 1000, 1400, { id: 'b' }), swim(24, 150, 200, { id: 'c' })], 'id=b')
  expect(region('Expérience gagnée')).toBe('Gagné le 22 décembre+0 XPUne séance est déjà comptée ce jour-là : celle-ci compte pour tes kilomètres et tes records, mais pas pour les 100 XP.')
  location.hash = '#/programme/natation/fin?id=c'
  await waitFor(() => expect(region('Expérience gagnée')).toBe('Gagné aujourd’hui+0 XPLes 100 XP viennent à partir de 200 m : celle-ci compte pour tes kilomètres.'))
})

test('objectif baissé après coup : le bonus reste à venir, sans la couleur de ce qui est gagné', async () => {
  await db.programSettings.put({ key: 'weeklySwimKm', value: 1 })
  await open([swim(24, 1800, 2304, { id: 'n' })], 'id=n')
  const text = screen.getByText(/viendra avec ta prochaine séance/)
  expect(text).not.toHaveClass('gold-text')
  location.hash = '#/programme/natation'
  await screen.findByRole('heading', { level: 1, name: 'Natation' })
  expect(await screen.findByText(/viendra avec ta prochaine séance/)).not.toHaveClass('gold-text')
})

describe('nouvel échelon', () => {
  const before = [swim(8, 800, 1040), swim(9, 800, 1040), swim(10, 800, 1040)]

  test('la fête, une seule fois, puis « Terminer »', async () => {
    await open([...before, swim(24, 1800, 2304, { id: 'n' })], 'id=n&nouveau=1&retour=%2Fprogramme%2Fnatation')
    const party = screen.getByRole('dialog', { name: 'Nouvel échelon !' })
    expect(plain(party)).toContain('Poisson-clownÉchelon 2 sur 12Tu as passé le cap des 400 XP.Prochain échelon : Crabe, dans 580 XP.')
    expect(party.querySelectorAll('[data-rank="Crevette"]')).toHaveLength(1)
    await userEvent.click(within(party).getByRole('button', { name: 'Continuer' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Terminer' }))
    await screen.findByRole('heading', { level: 1, name: 'Natation' })
    history.back()
    expect(await screen.findByRole('heading', { level: 1, name: 'Séance enregistrée' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('un bilan sans fête n’en gagne pas une plus tard, quand une autre séance fait changer d’échelon', async () => {
    await open([...before.slice(0, 2), swim(22, 800, 1040, { id: 'a' })], 'id=a&nouveau=1')
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Terminer' }))
    await screen.findByRole('heading', { level: 1, name: 'Natation' })
    await db.swims.add(swim(24, 800, 1040))
    history.back()
    await screen.findByRole('heading', { level: 1, name: 'Séance enregistrée' })
    await waitFor(() => expect(document.body).toHaveTextContent('Poisson-clown'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('pas pour une séance de plus dans le même échelon', async () => {
    await open([...before, swim(17, 800, 1040), swim(24, 800, 1040, { id: 'n' })], 'id=n&nouveau=1')
    expect(document.body).toHaveTextContent('Poisson-clown')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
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
