import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MoveCard } from './MoveCard'
import { beep, useWakeLock } from './restSignals'

vi.mock('./restSignals', () => ({ beep: vi.fn(), primeSound: vi.fn(), useWakeLock: vi.fn() }))

const T = new Date(2026, 11, 11, 18).getTime()
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const CAT_COW = { exerciseId: 'cat-cow', name: 'Chat-vache', seconds: 30, images: ['exos/cat-cow-main.webp'] }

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

test('Démarrer → compte à rebours → bip et fait à zéro, une seule fois', async () => {
  const onDone = vi.fn()
  render(<MoveCard move={CAT_COW} label="Étirements" onDone={onDone} />)
  const card = within(screen.getByRole('region', { name: 'Étirements : Chat-vache' }))
  expect(card.getByRole('heading', { level: 2, name: 'Chat-vache' })).toBeInTheDocument()
  expect(card.getByRole('timer')).toHaveTextContent('0:30')
  expect(card.getByRole('link', { name: 'Voir la démonstration' })).toHaveAttribute('href', '#/programme/exercices?exercice=cat-cow&retour=%2Fprogramme%2Fseance')
  fireEvent.click(card.getByRole('button', { name: 'Démarrer' }))
  expect(card.getByRole('button', { name: 'C’est fait' })).toBeInTheDocument()
  expect(useWakeLock).toHaveBeenLastCalledWith(true)
  await wait(10_000)
  expect(card.getByRole('timer')).toHaveTextContent('0:20')
  await wait(20_500)
  expect(onDone).toHaveBeenCalledWith('fait')
  expect(beep).toHaveBeenCalledTimes(1)
  await wait(5_000)
  expect(onDone).toHaveBeenCalledTimes(1)
})

test('fin vue au retour dans l’appli : fait, sans bip rattrapé', async () => {
  const onDone = vi.fn()
  render(<MoveCard move={CAT_COW} label="Étirements" onDone={onDone} />)
  fireEvent.click(screen.getByRole('button', { name: 'Démarrer' }))
  visibility = 'hidden'
  await wait(300_000)
  visibility = 'visible'
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(onDone).toHaveBeenCalledTimes(1)
  expect(onDone).toHaveBeenCalledWith('fait')
  expect(beep).not.toHaveBeenCalled()
})

test('Passer, et C’est fait avant la fin', async () => {
  const onDone = vi.fn()
  const { unmount } = render(<MoveCard move={CAT_COW} label="Échauffement" onDone={onDone} />)
  fireEvent.click(screen.getByRole('button', { name: 'Passer' }))
  expect(onDone).toHaveBeenLastCalledWith('passe')
  unmount()
  render(<MoveCard move={CAT_COW} label="Échauffement" onDone={onDone} />)
  fireEvent.click(screen.getByRole('button', { name: 'Démarrer' }))
  await wait(5_000)
  fireEvent.click(screen.getByRole('button', { name: 'C’est fait' }))
  expect(onDone).toHaveBeenLastCalledWith('fait')
  expect(beep).not.toHaveBeenCalled()
})

test('illustrations : une ou deux, décoratives', () => {
  render(<MoveCard move={{ ...CAT_COW, images: ['exos/a-start.webp', 'exos/a-peak.webp'] }} label="Échauffement" onDone={vi.fn()} />)
  const imgs = document.querySelectorAll('.move-images img')
  expect(imgs).toHaveLength(2)
  expect(imgs[0].getAttribute('src')).toMatch(/exos\/a-start\.webp$/)
  expect(imgs[0].getAttribute('alt')).toBe('')
})
