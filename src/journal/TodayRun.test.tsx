import { render, screen } from '@testing-library/react'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { run } from '../running/testRuns'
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

describe('bouton « Course »', () => {
  const button = () => screen.queryByRole('link', { name: 'Noter une course' })

  test('aujourd’hui : le formulaire, retour au Journal', async () => {
    render(<TodayPage />)
    await screen.findByRole('list', { name: 'Ta journée' })
    expect(button()).toHaveAttribute('href', '#/programme/course/noter?retour=%2Faujourdhui')
    expect(button()).toHaveTextContent('Course')
  })

  test('un jour passé : le formulaire de ce jour', async () => {
    location.hash = '#/aujourdhui?d=2026-12-08'
    render(<TodayPage />)
    await screen.findByRole('list', { name: 'Ta journée' })
    expect(button()).toHaveAttribute('href', '#/programme/course/noter?d=2026-12-08&retour=%2Faujourdhui%3Fd%3D2026-12-08')
  })

  test('absent d’un jour futur', async () => {
    location.hash = '#/aujourdhui?d=2026-12-11'
    render(<TodayPage />)
    await screen.findByRole('list', { name: 'Ta journée' })
    expect(button()).toBeNull()
    expect(screen.getByRole('button', { name: '+ Nouveau repas' })).toBeInTheDocument()
  })
})
