import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { match, training } from '../football/testFootball'
import { ride } from '../cycling/testRides'
import { run } from '../running/testRuns'
import { swim } from '../swimming/testSwims'
import { TodayPage } from './TodayPage'

beforeEach(async () => {
  await resetDb()
  location.hash = '#/aujourdhui'
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 19), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const plain = (el: Element) => el.textContent!.replace(/\u00a0/g, ' ')

test('course du jour : heure, distance, durée, allure et XP ; elle rouvre son bilan avec un retour vers ce jour', async () => {
  // +100, et deux records : la plus longue et le 5 km.
  await db.runs.bulkAdd([run(9, 5, 1700), run(10, 8, 2592, { id: 'today' })])
  render(<TodayPage />)
  const link = await screen.findByRole('link', { name: /Course · 8/ })
  expect(plain(link)).toBe('Course · 8 km43:12 · 5:24 /km+120 XP')
  expect(link.closest('li')).toHaveTextContent(/^17:10/)
  expect(link).toHaveAttribute('href', '#/programme/course/fin?id=today&retour=%2Faujourdhui')
})

test('un autre jour, sans XP : rien à droite, et le retour vers cette date', async () => {
  await db.runs.add(run(8, 0.8, 300, { id: 'short' }))
  location.hash = '#/aujourdhui?d=2026-12-08'
  render(<TodayPage />)
  const link = await screen.findByRole('link', { name: /Course · 0,8/ })
  expect(link).not.toHaveTextContent(/XP/)
  expect(link).toHaveAttribute('href', '#/programme/course/fin?id=short&retour=%2Faujourdhui%3Fd%3D2026-12-08')
})

describe('bouton « + Noter un sport »', () => {
  const button = () => screen.queryByRole('button', { name: '+ Noter un sport' })
  const pick = async () => {
    await screen.findByRole('list', { name: 'Ta journée' })
    await userEvent.click(button()!)
    return within(screen.getByRole('dialog', { name: 'Quel sport ?' }))
  }
  const rows = (sheet: Awaited<ReturnType<typeof pick>>) => sheet.getAllByRole('link').map((a) => [a.textContent!.replace('›', ''), a.getAttribute('href')])

  test('aujourd’hui : un sport par ligne, chacun ouvre son formulaire, retour au Journal', async () => {
    render(<TodayPage />)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(rows(await pick())).toEqual([
      ['Course à pied', '#/programme/course/noter?retour=%2Faujourdhui'],
      ['Vélo', '#/programme/velo/noter?retour=%2Faujourdhui'],
      ['Natation', '#/programme/natation/noter?retour=%2Faujourdhui'],
      ['Football', '#/programme/football/noter?retour=%2Faujourdhui'],
    ])
  })

  test('un jour passé : les formulaires de ce jour', async () => {
    location.hash = '#/aujourdhui?d=2026-12-08'
    render(<TodayPage />)
    const from = '?d=2026-12-08&retour=%2Faujourdhui%3Fd%3D2026-12-08'
    expect(rows(await pick()).map(([, href]) => href)).toEqual([`#/programme/course/noter${from}`, `#/programme/velo/noter${from}`, `#/programme/natation/noter${from}`, `#/programme/football/noter${from}`])
  })

  test('« Annuler », ou toucher à côté : la feuille se ferme, et se rouvre', async () => {
    render(<TodayPage />)
    await userEvent.click((await pick()).getByRole('button', { name: 'Annuler' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    // Toucher la feuille elle-même ne la ferme pas ; toucher le fond, si.
    await userEvent.click((await pick()).getByRole('heading', { name: 'Quel sport ?' }))
    await userEvent.click(screen.getByRole('dialog'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('changer de jour, feuille ouverte : elle se ferme', async () => {
    render(<TodayPage />)
    await pick()
    act(() => {
      location.hash = '#/aujourdhui?d=2026-12-08'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    await screen.findByRole('heading', { level: 1, name: /8 décembre/ })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('absent d’un jour futur', async () => {
    location.hash = '#/aujourdhui?d=2026-12-11'
    render(<TodayPage />)
    await screen.findByRole('list', { name: 'Ta journée' })
    expect(button()).toBeNull()
    expect(screen.getByRole('button', { name: '+ Nouveau repas' })).toBeInTheDocument()
  })
})

describe('vélo', () => {
  test('sortie du jour à son heure, ses mètres à droite ; elle rouvre son bilan avec un retour vers ce jour', async () => {
    await db.rides.add(ride(8, 42.5, 6510, 520, { id: 'v' }))
    await db.runs.add(run(8, 5, 1700))
    location.hash = '#/aujourdhui?d=2026-12-08'
    render(<TodayPage />)
    const link = await screen.findByRole('link', { name: /Vélo · 42,5/ })
    expect(plain(link)).toBe('Vélo · 42,5 km1:48:30 · 23,5 km/h+520 m')
    expect(link.closest('li')).toHaveTextContent(/^14:00/)
    expect(link).toHaveAttribute('href', '#/programme/velo/fin?id=v&retour=%2Faujourdhui%3Fd%3D2026-12-08')
    // La course de 17:10 vient après.
    expect(link.compareDocumentPosition(screen.getByRole('link', { name: /Course · 5/ }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  test('sans dénivelé : rien à droite', async () => {
    await db.rides.add(ride(10, 20, 3600))
    render(<TodayPage />)
    expect(plain(await screen.findByRole('link', { name: /Vélo · 20/ }))).toBe('Vélo · 20 km1:00:00 · 20 km/h')
  })
})

test('natation : la séance à son heure, sans rien à droite ; elle rouvre son bilan avec un retour vers ce jour', async () => {
  await db.swims.add(swim(8, 1800, 2304, { id: 'n' }))
  location.hash = '#/aujourdhui?d=2026-12-08'
  render(<TodayPage />)
  const link = await screen.findByRole('link', { name: /Natation · 1/ })
  expect(plain(link)).toBe('Natation · 1 800 m38:24 · 2:08 /100 m')
  expect(link.closest('li')).toHaveTextContent(/^12:15/)
  expect(link).toHaveAttribute('href', '#/programme/natation/fin?id=n&retour=%2Faujourdhui%3Fd%3D2026-12-08')
})

test('football : match et entraînement à leur heure, avec leur XP ; ils rouvrent leur bilan', async () => {
  await db.football.bulkAdd([match(8, 3, 1, 1, 1, { id: 'm' }), training(8, { time: '19:00' })])
  location.hash = '#/aujourdhui?d=2026-12-08'
  render(<TodayPage />)
  const link = await screen.findByRole('link', { name: /Football · gagné/ })
  expect(plain(link)).toBe('Football · gagné 3 – 190 min · 1 but, 1 passe+120 XP')
  expect(link.closest('li')).toHaveTextContent(/^15:00/)
  expect(link).toHaveAttribute('href', '#/programme/football/fin?id=m&retour=%2Faujourdhui%3Fd%3D2026-12-08')
  // Deuxième séance du jour : rien à droite.
  expect(plain(screen.getByRole('link', { name: /Football · entraînement/ }))).toBe('Football · entraînement75 min')
})
