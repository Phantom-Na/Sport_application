import { act, fireEvent, render, screen } from '@testing-library/react'
import type { RestState } from './rest'
import { RestBanner } from './RestBanner'
import { beep, useWakeLock } from './restSignals'

vi.mock('./restSignals', () => ({ beep: vi.fn(), primeSound: vi.fn(), useWakeLock: vi.fn() }))

const T = new Date(2026, 11, 11, 18).getTime()
const rest = (over: Partial<RestState> = {}): RestState => ({ startedAt: T, duration: 90, kind: 'series', nextName: 'Développé couché', nextSet: 2, ...over })
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const timer = () => screen.getByRole('timer')

let visibility: DocumentVisibilityState = 'visible'
beforeAll(() => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility }))
beforeEach(() => {
  vi.useFakeTimers({ now: T })
  vi.mocked(beep).mockClear()
  vi.mocked(useWakeLock).mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  visibility = 'visible'
})

test('compte à rebours depuis la dernière série, écran gardé allumé', async () => {
  render(<RestBanner rest={rest()} />)
  expect(screen.getByRole('region', { name: 'Repos' })).toBeInTheDocument()
  expect(screen.getByText('Repos avant la série 2')).toBeInTheDocument()
  expect(screen.getByText('Développé couché')).toBeInTheDocument()
  expect(timer()).toHaveTextContent('1:30')
  await wait(66_000)
  expect(timer()).toHaveTextContent('0:24')
  expect(useWakeLock).toHaveBeenLastCalledWith(true)
  expect(beep).not.toHaveBeenCalled()
})

test('« +30 s » allonge ce repos ; « Passer » cache le bandeau et libère l’écran', async () => {
  render(<RestBanner rest={rest()} />)
  await wait(66_000)
  fireEvent.click(screen.getByRole('button', { name: '+30 s' }))
  expect(timer()).toHaveTextContent('0:54')
  fireEvent.click(screen.getByRole('button', { name: 'Passer' }))
  expect(screen.queryByRole('region', { name: 'Repos' })).toBeNull()
  expect(useWakeLock).toHaveBeenLastCalledWith(false)
})

test('changement d’exercice : « Repos avant l’exercice suivant »', () => {
  render(<RestBanner rest={rest({ kind: 'exercice', duration: 120, nextName: 'Dips', nextSet: 1 })} />)
  expect(screen.getByText("Repos avant l'exercice suivant")).toBeInTheDocument()
  expect(screen.getByText('Dips')).toBeInTheDocument()
  expect(timer()).toHaveTextContent('2:00')
})

test('fin vue en direct : « Repos terminé », un seul bip, écran libéré', async () => {
  render(<RestBanner rest={rest()} />)
  await wait(90_000)
  await wait(5_000)
  expect(screen.getByText("Repos terminé, c'est reparti !")).toBeInTheDocument()
  expect(screen.getByText('Série 2 · Développé couché')).toBeInTheDocument()
  expect(screen.queryByRole('timer')).toBeNull()
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.getByRole('status')).toHaveTextContent('Repos terminé')
  expect(beep).toHaveBeenCalledTimes(1)
  expect(useWakeLock).toHaveBeenLastCalledWith(false)
})

test('repos déjà fini à l’ouverture : « Repos terminé » sans bip', () => {
  render(<RestBanner rest={rest({ startedAt: T - 10 * 60_000 })} />)
  expect(screen.getByText("Repos terminé, c'est reparti !")).toBeInTheDocument()
  expect(beep).not.toHaveBeenCalled()
})

test('retour dans l’appli après la fin du repos : pas de bip rattrapé', async () => {
  render(<RestBanner rest={rest()} />)
  await wait(30_000)
  visibility = 'hidden'
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  // L'iPhone fige l'appli : l'heure avance sans que le minuteur tourne.
  vi.setSystemTime(T + 5 * 60_000)
  visibility = 'visible'
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  await wait(1_000)
  expect(screen.getByText("Repos terminé, c'est reparti !")).toBeInTheDocument()
  expect(beep).not.toHaveBeenCalled()
})

test('appli cachée au moment exact de la fin : pas de bip', async () => {
  render(<RestBanner rest={rest()} />)
  await wait(89_000)
  visibility = 'hidden'
  await wait(2_000)
  expect(beep).not.toHaveBeenCalled()
})

test('le repos change sans nouvelle série (« Plus tard » après la fin) : temps juste tout de suite, et un bip à la nouvelle fin', async () => {
  const { rerender } = render(<RestBanner rest={rest()} />)
  await wait(100_000)
  expect(beep).toHaveBeenCalledTimes(1)
  rerender(<RestBanner rest={rest({ kind: 'exercice', duration: 120, nextName: 'Dips', nextSet: 1 })} />)
  expect(timer()).toHaveTextContent('0:20')
  await wait(21_000)
  expect(screen.getByText("Repos terminé, c'est reparti !")).toBeInTheDocument()
  expect(beep).toHaveBeenCalledTimes(2)
})
