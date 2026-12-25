import { act, render, screen, waitFor, within } from '@testing-library/react'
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

const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const rows = (name: string) => within(screen.getByRole('list', { name })).getAllByRole('listitem').map(plain)

describe('page Vélo', () => {
  const open = async () => {
    location.hash = '#/programme/velo'
    render(<Routed />)
    return screen.findByRole('region', { name: 'Ta semaine' })
  }

  test('vide : la semaine à zéro, le premier sommet, des tirets aux records, aucune sortie', async () => {
    const week = await open()
    expect(screen.getByRole('heading', { level: 1, name: 'Vélo' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme')
    expect(plain(week)).toContain('0 km sur 50 cette semaine')
    expect(plain(week)).toContain('Encore 50 km pour ton objectif')
    expect(screen.getByRole('link', { name: '+ Noter une sortie' })).toHaveAttribute('href', '#/programme/velo/noter')
    const summits = screen.getByRole('link', { name: /^Sommets/ })
    expect(summits).toHaveAttribute('href', '#/programme/velo/sommets')
    expect(plain(summits)).toContain('Butte Montmartre · 0 / 130 m')
    expect(rows('Tes records')).toEqual(['Plus longue—', 'Plus grimpée—', 'Plus rapide—'])
    expect(screen.getByText('Aucune sortie pour l’instant.')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Kilomètres par semaine/ })).toBeNull()
  })

  test('l’objectif se règle de 5 en 5, sans toucher à celui de la course', async () => {
    const week = await open()
    await userEvent.click(screen.getByRole('button', { name: 'Augmenter l’objectif' }))
    await waitFor(() => expect(plain(week)).toContain('Objectif : 55 km par semaine'))
    expect(await db.programSettings.toArray()).toEqual([{ key: 'weeklyRideKm', value: 55 }])
  })

  test('semaine, sommet, graphique, records et liste, la plus récente d’abord', async () => {
    await db.rides.bulkAdd([ride(24, 42.5, 6510, 520, { id: 'last', feeling: 'normal' }), ride(22, 19, 3120), ride(19, 58, 9660, 1870, { feeling: 'dur' })])
    const week = await open()
    expect(plain(week)).toContain('61,5 km sur 50 cette semaine')
    expect(plain(week)).toContain('Objectif de la semaine atteint')
    // 2 390 − 1 595 = 795 m sur le Ventoux.
    expect(plain(screen.getByRole('link', { name: /^Sommets/ }))).toContain('Mont Ventoux · 795 / 1 910 m')
    expect(screen.getByRole('img', { name: /Kilomètres par semaine.*du 14 déc\. : 58 km ; cette semaine : 61,5 km\. Objectif : 50 km\./ })).toBeInTheDocument()
    expect(rows('Tes records')).toEqual(['Plus longue58 km', 'Plus grimpée1 870 m', 'Plus rapide23,5 km/h'])
    expect(rows('Tes sorties')).toEqual([
      'Aujourd’huinormal42,5 km1:48:30 · 23,5 km/h · 520 m',
      'Mardi 22 déc.19 km52:00 · 21,9 km/h',
      'Samedi 19 déc.dur58 km2:41:00 · 21,6 km/h · 1 870 m',
    ])
    expect(within(screen.getByRole('list', { name: 'Tes sorties' })).getAllByRole('link')[0]).toHaveAttribute('href', '#/programme/velo/fin?id=last&retour=%2Fprogramme%2Fvelo')
  })

  test('appli gardée ouverte jusqu’à la semaine suivante : la semaine repart de zéro', async () => {
    await db.rides.add(ride(27, 42.5, 6510))
    vi.setSystemTime(new Date(2026, 11, 27, 20))
    const week = await open()
    expect(plain(week)).toContain('42,5 km sur 50')
    vi.setSystemTime(new Date(2026, 11, 28, 8))
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(plain(week)).toContain('0 km sur 50')
  })

  test('10 sorties, puis toutes', async () => {
    await db.rides.bulkAdd(Array.from({ length: 12 }, (_, i) => ride(i + 1, 20, 3600)))
    await open()
    expect(rows('Tes sorties')).toHaveLength(10)
    await userEvent.click(screen.getByRole('button', { name: 'Voir toutes les sorties (12)' }))
    expect(rows('Tes sorties')).toHaveLength(12)
  })
})

describe('page Sommets', () => {
  const open = async () => {
    location.hash = '#/programme/velo/sommets'
    render(<Routed />)
    return plain(await screen.findByRole('group', { name: 'Totaux' }))
  }
  const row = (name: string) => plain(screen.getByRole('listitem', { name }))

  test('au départ : 0 m, au pied de la butte Montmartre', async () => {
    expect(await open()).toBe('0 mgrimpés0sortie0sommet')
    expect(screen.getByRole('heading', { level: 1, name: 'Sommets' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/velo')
    expect(plain(screen.getByRole('region', { name: 'Ta montée' }))).toContain('Tu gravis · 1 sur 12Butte MontmartreEncore 130 m')
    expect(row('1 Butte Montmartre')).toContain('0 / 130 mToi')
    expect(screen.getAllByRole('listitem')).toHaveLength(12)
  })

  test('sommets gravis avec leur jour, celui en cours, ceux à venir', async () => {
    await db.rides.bulkAdd([ride(3, 30, 5400, 200), ride(12, 60, 10_800, 1500), ride(20, 60, 10_800, 1640), ride(22, 20, 3600)])
    expect(await open()).toBe('3 340 mgrimpés4sorties2sommets')
    expect(row('1 Butte Montmartre')).toContain('130 m · gravi le 3 déc.')
    expect(row('2 Puy de Dôme')).toContain('1 465 m · gravi le 12 déc.')
    expect(row('3 Mont Ventoux')).toContain('1 745 / 1 910 mToi')
    expect(screen.getByRole('listitem', { name: '3 Mont Ventoux' }).textContent).toContain('745\u00a0/\u00a01')
    expect(row('4 Canigou')).toMatch(/2 784 m$/)
  })

  test('le premier du mois : « 1er »', async () => {
    await db.rides.add(ride(1, 30, 5400, 200))
    await open()
    expect(row('1 Butte Montmartre')).toContain('gravi le 1er déc.')
  })

  test('tout gravi : douze jours, plus de « Toi »', async () => {
    await db.rides.bulkAdd(Array.from({ length: 12 }, (_, i) => ride(i + 1, 100, 25_200, 5000)))
    expect(await open()).toBe('60 000 mgrimpés12sorties12sommets')
    expect(screen.queryByText('Toi')).toBeNull()
    expect(row('12 Everest')).toContain('8 849 m · gravi le 12 déc.')
  })
})
