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

  test('vide : la semaine à zéro, la première traversée, des tirets aux records, aucune séance', async () => {
    const week = await open()
    expect(screen.getByRole('heading', { level: 1, name: 'Natation' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme')
    expect(plain(week)).toContain('0 km sur 3 cette semaine')
    expect(plain(week)).toContain('Encore 3 km pour ton objectif')
    expect(screen.getByRole('link', { name: '+ Noter une séance' })).toHaveAttribute('href', '#/programme/natation/noter')
    const crossings = screen.getByRole('link', { name: /^Traversées/ })
    expect(crossings).toHaveAttribute('href', '#/programme/natation/traversees')
    expect(plain(crossings)).toContain('Alcatraz · 0 / 2,5 km')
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

  test('semaine, traversée, graphique, records et liste en mètres, avec le lieu', async () => {
    await db.swims.bulkAdd([
      swim(24, 1800, 2304, { id: 'last', feeling: 'normal' }),
      swim(22, 1500, 1980, { feeling: 'dur', openWater: true }),
      swim(19, 2000, 2600, { openWater: true }),
      swim(18, 400, 600),
    ])
    const week = await open()
    expect(plain(week)).toContain('3,3 km sur 3 cette semaine')
    expect(plain(week)).toContain('Objectif de la semaine atteint')
    expect(plain(screen.getByRole('link', { name: /^Traversées/ }))).toContain('Dardanelles · 3,2 / 4,5 km')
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

describe('page Traversées', () => {
  const open = async () => {
    location.hash = '#/programme/natation/traversees'
    render(<Routed />)
    return plain(await screen.findByRole('group', { name: 'Totaux' }))
  }
  const row = (name: string) => plain(screen.getByRole('listitem', { name }))

  test('au départ : 0 km, sur la première rive', async () => {
    expect(await open()).toBe('0 kmnagés0séance0traversée')
    expect(screen.getByRole('heading', { level: 1, name: 'Traversées' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/natation')
    expect(plain(screen.getByRole('region', { name: 'Ta traversée' }))).toContain('Tu traverses · 1 sur 12AlcatrazEncore 2,5 km')
    expect(screen.getByRole('img', { name: '0 km nagés sur 2,5 km' })).toBeInTheDocument()
    expect(row('1 Alcatraz')).toContain('0 / 2,5 kmToi')
    expect(screen.getAllByRole('listitem')).toHaveLength(12)
  })

  test('traversées faites avec leur jour, celle en cours, celles à venir avec leur pays', async () => {
    await db.swims.bulkAdd([swim(1, 2500, 3300), swim(12, 5000, 6600), swim(20, 1800, 2304)])
    expect(await open()).toBe('9,3 kmnagés3séances2traversées')
    expect(row('1 Alcatraz')).toContain('2,5 km · faite le 1er déc.')
    expect(row('2 Dardanelles')).toContain('4,5 km · faite le 12 déc.')
    expect(row('3 Bosphore')).toContain('2,3 / 6,5 kmToi')
    expect(row('6 Tsugaru')).toMatch(/19,5 km · Japon$/)
  })

  test('presque au bout : « 2,49 », jamais « 2,5 / 2,5 »', async () => {
    await db.swims.add(swim(1, 2499, 3300))
    await open()
    expect(row('1 Alcatraz')).toContain('2,49 / 2,5 km')
    expect(plain(screen.getByRole('region', { name: 'Ta traversée' }))).toContain('Encore 10 m')
  })

  test('mètres impairs : le total s’écrit comme la traversée', async () => {
    await db.swims.add(swim(1, 1975, 2600))
    expect(await open()).toBe('1,97 kmnagés1séance0traversée')
    expect(row('1 Alcatraz')).toContain('1,97 / 2,5 km')
  })

  test('tout fait : douze jours, plus de « Toi »', async () => {
    await db.swims.bulkAdd(Array.from({ length: 10 }, (_, i) => swim(i + 1, 30_000, 36_000)))
    expect(await open()).toBe('300 kmnagés10séances12traversées')
    expect(screen.queryByText('Toi')).toBeNull()
    expect(row('12 Lac Léman')).toContain('70 km · faite le 10 déc.')
  })
})
