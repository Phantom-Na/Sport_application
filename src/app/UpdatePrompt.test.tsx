import { act, render, screen } from '@testing-library/react'
import { UpdatePrompt } from './UpdatePrompt'

const pwa = vi.hoisted(() => ({ needRefresh: false, reg: null as unknown }))
vi.mock('virtual:pwa-register/react', async () => {
  const { useEffect } = await import('react')
  return {
    // Comme la vraie bibliothèque : onRegisteredSW est appelé une fois le service worker enregistré.
    useRegisterSW: (opts?: { onRegisteredSW?: (url: string, reg: unknown) => void }) => {
      useEffect(() => opts?.onRegisteredSW?.('sw.js', pwa.reg), [])
      return { needRefresh: [pwa.needRefresh, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }
    },
  }
})

const installingReg = () => {
  const sw = Object.assign(new EventTarget(), { state: 'installing' })
  return Object.assign(new EventTarget(), { update: async () => undefined, installing: sw })
}
const setController = (c: object | null) =>
  Object.defineProperty(navigator, 'serviceWorker', { value: { controller: c }, configurable: true })

afterEach(() => {
  pwa.needRefresh = false
  pwa.reg = null
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

test('nouvelle version en cours de téléchargement : on le dit, sans bouton', async () => {
  setController({})
  pwa.reg = installingReg()
  await act(async () => render(<UpdatePrompt />))
  expect(screen.getByRole('status')).toHaveTextContent('Téléchargement de la nouvelle version…')
  expect(screen.queryByRole('button')).toBeNull()
})

test('premier lancement (aucune version encore installée) : pas de bandeau', async () => {
  setController(null)
  pwa.reg = installingReg()
  await act(async () => render(<UpdatePrompt />))
  expect(screen.queryByRole('status')).toBeNull()
})

test('nouvelle version prête : le bouton « Mettre à jour »', async () => {
  setController({})
  pwa.needRefresh = true
  await act(async () => render(<UpdatePrompt />))
  expect(screen.getByRole('status')).toHaveTextContent('Nouvelle version disponible')
  expect(screen.getByRole('button', { name: 'Mettre à jour' })).toBeInTheDocument()
})
