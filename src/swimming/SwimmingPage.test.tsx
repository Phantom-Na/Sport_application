import { act, render, screen, waitFor, within } from '@testing-library/react'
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

const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const rows = (name: string) => within(screen.getByRole('list', { name })).getAllByRole('listitem').map(plain)

describe('page Natation', () => {
  const open = async () => {
    location.hash = '#/programme/natation'
    render(<Routed />)
    return screen.findByRole('region', { name: 'Ta semaine' })
  }

  test('vide : la semaine à zéro, le premier échelon, des tirets aux records, aucune séance', async () => {
    const week = await open()
    expect(screen.getByRole('heading', { level: 1, name: 'Natation' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme')
    expect(plain(week)).toContain('0 km sur 3 cette semaine')
    expect(plain(week)).toContain('Encore 3 km pour le bonus de la semaine (+100 XP)')
    expect(screen.getByRole('link', { name: '+ Noter une séance' })).toHaveAttribute('href', '#/programme/natation/noter')
    const rank = screen.getByRole('link', { name: /^Échelon/ })
    expect(rank).toHaveAttribute('href', '#/programme/echelon?sport=natation')
    expect(plain(rank)).toContain('Crevette · 1 sur 12 · 0 XP')
    expect(rows('Tes records')).toEqual(['Plus longue—', 'Plus rapide—'])
    expect(screen.getByText('Aucune séance pour l’instant.')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Kilomètres par semaine/ })).toBeNull()
  })

  test('l’objectif se règle de 1 en 1, sans toucher aux autres sports', async () => {
    const week = await open()
    await userEvent.click(screen.getByRole('button', { name: 'Augmenter l’objectif' }))
    await waitFor(() => expect(plain(week)).toContain('Objectif : 4 km par semaine'))
    expect(await db.programSettings.toArray()).toEqual([{ key: 'weeklySwimKm', value: 4 }])
  })

  test('semaine, échelon, graphique, records et liste en mètres, avec le lieu', async () => {
    await db.swims.bulkAdd([
      swim(24, 1800, 2304, { id: 'last', feeling: 'normal' }),
      swim(22, 1500, 1980, { feeling: 'dur', openWater: true }),
      swim(19, 2000, 2600, { openWater: true }),
      swim(18, 400, 600),
    ])
    const week = await open()
    expect(plain(week)).toContain('3,3 km sur 3 cette semaine')
    expect(plain(week)).toContain('Bonus de la semaine gagné (+100 XP)')
    // Quatre jours, deux records (le 19 : la plus longue et la plus rapide), un troisième le 24, et le bonus de la semaine.
    expect(plain(screen.getByRole('link', { name: /^Échelon/ }))).toContain('Poisson-clown · 2 sur 12 · 530 XP')
    expect(screen.getByRole('img', { name: /Kilomètres par semaine.*du 14 déc\. : 2,4 km ; cette semaine : 3,3 km\. Objectif : 3 km\./ })).toBeInTheDocument()
    expect(rows('Tes records')).toEqual(['Plus longue2 000 m', 'Plus rapide2:08 /100 m'])
    expect(rows('Tes séances')).toEqual([
      'Aujourd’huinormal1 800 m38:24 · 2:08 /100 m',
      'Mardi 22 déc.mer ou lac · dur1 500 m33:00 · 2:12 /100 m',
      'Samedi 19 déc.mer ou lac2 000 m43:20 · 2:10 /100 m',
      'Vendredi 18 déc.400 m10:00 · 2:30 /100 m',
    ])
    expect(within(screen.getByRole('list', { name: 'Tes séances' })).getAllByRole('link')[0]).toHaveAttribute('href', '#/programme/natation/fin?id=last&retour=%2Fprogramme%2Fnatation')
  })

  test.each([
    [[975], '0,97 km sur 3', 'Encore 2,03 km'],
    [[1975, 1022], '2,99 km sur 3', 'Encore 10 m'],
  ])('mètres impairs %j : le fait et le reste se complètent', async (lengths, done, left) => {
    await db.swims.bulkAdd(lengths.map((m) => swim(24, m, m * 1.3)))
    const week = plain(await open())
    expect(week).toContain(done)
    expect(week).toContain(left)
  })

  test('appli gardée ouverte jusqu’à la semaine suivante : la semaine repart de zéro', async () => {
    await db.swims.add(swim(27, 1800, 2304))
    vi.setSystemTime(new Date(2026, 11, 27, 20))
    const week = await open()
    expect(plain(week)).toContain('1,8 km sur 3')
    vi.setSystemTime(new Date(2026, 11, 28, 8))
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(plain(week)).toContain('0 km sur 3')
  })
})
