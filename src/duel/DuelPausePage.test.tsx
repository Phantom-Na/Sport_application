import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { DuelPause } from '../db/types'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { heldDays } from './testDuel'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2027, 1, 14, 18), toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const seed = (pauses: DuelPause[] = [], rival = 'Sam') => db.duel.put({ id: 'pompes', rival, pauses })
const pauses = async () => (await db.duel.get('pompes'))?.pauses
const main = () => plain(screen.getByRole('main'))
const open = async (page: 'pause' | 'regles') => {
  location.hash = `#/programme/defi/${page}`
  render(<Routed />)
  await waitFor(() => expect(screen.getByRole('main')).not.toHaveAttribute('aria-busy'))
}
const setDate = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const START = 'Premier jour sans pompes'
const RESUME = 'Jour de la reprise'

describe('mettre en pause', () => {
  test('aujourd’hui d’office : la page du défi dit « en pause »', async () => {
    await seed()
    await open('pause')
    expect(screen.getByRole('heading', { level: 1, name: 'Blessé ou malade' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/defi')
    expect(main()).toContain('Préviens Sam le jour même')
    expect(screen.getByLabelText(START)).toHaveValue('2027-02-14')
    expect(screen.queryByText(/seront à refaire/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Mettre en pause' }))
    expect(await screen.findByText('En pause depuis le dimanche 14 février')).toBeInTheDocument()
    expect(await pauses()).toEqual([{ from: '2027-02-14' }])
  })

  test('un autre jour : prévient si des pompes y sont déjà notées', async () => {
    await db.duelDays.bulkAdd(heldDays('2027-02-12'))
    await seed()
    await open('pause')
    setDate(START, '2027-02-12')
    expect(screen.getByText(/seront à refaire/)).toBeInTheDocument()
    setDate(START, '2027-02-13')
    expect(screen.queryByText(/seront à refaire/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Mettre en pause' }))
    await waitFor(async () => expect(await pauses()).toEqual([{ from: '2027-02-13' }]))
  })

  test('journée déjà tenue : conseille de commencer demain', async () => {
    await db.duelDays.bulkAdd(heldDays('2027-02-14'))
    await seed()
    await open('pause')
    expect(screen.getByText(/Ta journée est tenue/)).toHaveTextContent('mets plutôt en pause demain')
  })

  test.each([['2027-02-15'], ['2026-12-31'], ['2027-02-05'], ['']])('refuse le %s : futur, avant le départ, avant la dernière reprise ou vide', async (date) => {
    await seed([{ from: '2027-02-02', to: '2027-02-08' }])
    await open('pause')
    setDate(START, date)
    expect(screen.getByRole('button', { name: 'Mettre en pause' })).toBeDisabled()
    expect(plain(screen.getByRole('alert'))).toBe('Choisis un jour entre le 8 février et aujourd’hui.')
  })
})

describe('reprendre', () => {
  test('le nombre qui attend, puis la nouvelle fin', async () => {
    await seed([{ from: '2027-02-10' }])
    await open('pause')
    expect(main()).toContain('En pause depuis le mercredi 10 février')
    expect(main()).toContain('Vous repartez au jour 41 : 41 pompes.')
    expect(screen.getByLabelText(RESUME)).toHaveValue('2027-02-14')
    setDate(RESUME, '2027-02-13')
    await userEvent.click(screen.getByRole('button', { name: 'Reprendre le défi' }))
    expect(await screen.findByText('Jour 42 sur 365')).toBeInTheDocument()
    expect(await pauses()).toEqual([{ from: '2027-02-10', to: '2027-02-13' }])
  })

  test('refuse un jour avant la pause ou dans le futur', async () => {
    await seed([{ from: '2027-02-10' }])
    await open('pause')
    for (const date of ['2027-02-09', '2027-02-15']) {
      setDate(RESUME, date)
      expect(screen.getByRole('button', { name: 'Reprendre le défi' })).toBeDisabled()
      expect(plain(screen.getByRole('alert'))).toBe('Choisis un jour entre le 10 février et aujourd’hui.')
    }
  })
})

test('les pauses passées, leur durée, la fin du défi, et de quoi en supprimer une', async () => {
  await seed([{ from: '2027-01-10', to: '2027-01-11' }, { from: '2027-02-02', to: '2027-02-08' }])
  await open('pause')
  const list = screen.getByRole('list', { name: 'Vos pauses' })
  expect(within(list).getAllByRole('listitem').map(plain)).toEqual(['Le 10 janvier 1 jourSupprimer', 'Du 2 au 7 février 6 joursSupprimer'])
  expect(main()).toContain('Dernier jour du défi : vendredi 7 janvier 2028')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await userEvent.click(within(list).getByRole('button', { name: 'Supprimer la pause : du 2 au 7 février' }))
  expect(confirm).toHaveBeenCalledWith('Supprimer cette pause ? Le numéro des jours suivants change.')
  expect(await pauses()).toHaveLength(2)
  confirm.mockReturnValue(true)
  await userEvent.click(within(list).getByRole('button', { name: 'Supprimer la pause : du 2 au 7 février' }))
  await waitFor(async () => expect(await pauses()).toEqual([{ from: '2027-01-10', to: '2027-01-11' }]))
  expect(await screen.findByText(/samedi 1er janvier 2028/)).toBeInTheDocument()
})

test('avant le départ, rien à mettre en pause', async () => {
  vi.setSystemTime(new Date(2026, 11, 28))
  await open('pause')
  expect(main()).toContain('Le défi commence le vendredi 1er janvier 2027.')
  expect(screen.queryByRole('button', { name: 'Mettre en pause' })).toBeNull()
})

describe('les règles', () => {
  test('tout le contrat : chaque jour, la vidéo, le restaurant à 40 € au plus, les cas particuliers', async () => {
    await open('regles')
    expect(screen.getByRole('heading', { level: 1, name: 'Les règles' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/defi')
    for (const rule of ['1 le 1er janvier, 365 le 31 décembre', 'Jamais la veille ni le lendemain', 'Pas sur les genoux', 'jusqu’au lendemain 23 h 59', 'dans les 30 jours', '40 € au plus', 'c’est le gagnant qui le choisit', 'chacun paie sa part', 'si l’autre est d’accord'])
      expect(main()).toContain(rule)
    expect(screen.getByRole('link', { name: 'Mettre en pause' })).toHaveAttribute('href', '#/programme/defi/pause')
  })

  test('le bouton suit l’état du défi', async () => {
    await seed([{ from: '2027-02-10' }])
    await open('regles')
    expect(await screen.findByRole('link', { name: 'Reprendre le défi' })).toHaveAttribute('href', '#/programme/defi/pause')
  })

  test('avant le départ, pas de bouton', async () => {
    vi.setSystemTime(new Date(2026, 11, 28))
    await open('regles')
    expect(main()).toContain('Blessé ou malade')
    expect(screen.queryByRole('link', { name: /pause|Reprendre/ })).toBeNull()
  })
})
