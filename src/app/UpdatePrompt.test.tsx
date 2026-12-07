import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UpdatePrompt } from './UpdatePrompt'
import { reloadPage } from './updates'

const pwa = vi.hoisted(() => ({ needRefresh: false, reg: undefined as unknown, updateServiceWorker: vi.fn(async () => {}) }))
vi.mock('virtual:pwa-register/react', async () => {
  const { useEffect, useState } = await import('react')
  return {
    // Comme la vraie bibliothèque : onRegisteredSW est appelé une fois le service worker enregistré.
    useRegisterSW: (opts?: { onRegisteredSW?: (url: string, reg: unknown) => void }) => {
      const nr = useState(pwa.needRefresh)
      useEffect(() => {
        if (pwa.reg) opts?.onRegisteredSW?.('sw.js', pwa.reg)
      }, [])
      return { needRefresh: nr, offlineReady: [false, () => {}], updateServiceWorker: pwa.updateServiceWorker }
    },
  }
})
vi.mock('./updates', async (importOriginal) => ({ ...(await importOriginal<typeof import('./updates')>()), reloadPage: vi.fn() }))

type FakeWorker = EventTarget & { state: string }
const worker = (state: string): FakeWorker => Object.assign(new EventTarget(), { state })
const fakeReg = ({ installing = null, waiting = null }: { installing?: FakeWorker | null; waiting?: FakeWorker | null } = {}) =>
  Object.assign(new EventTarget(), { update: async () => undefined, installing, waiting })
/** navigator.serviceWorker : `controller` présent dès qu'une version de l'appli est déjà en place. */
const setServiceWorker = (controller: object | null, current?: unknown) => {
  const sw = Object.assign(new EventTarget(), { controller, getRegistration: async () => current })
  Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true })
  return sw
}
const show = () => act(async () => void render(<UpdatePrompt />))

afterEach(() => {
  pwa.needRefresh = false
  pwa.reg = undefined
  pwa.updateServiceWorker.mockClear()
  vi.mocked(reloadPage).mockClear()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

test('nouvelle version en cours de téléchargement : on le dit, sans bouton', async () => {
  setServiceWorker({})
  pwa.reg = fakeReg({ installing: worker('installing') })
  await show()
  expect(screen.getByRole('status')).toHaveTextContent('Téléchargement de la nouvelle version…')
  expect(screen.queryByRole('button')).toBeNull()
})

test('le téléchargement lancé dès l’ouverture est signalé sans attendre la fin de l’enregistrement', async () => {
  setServiceWorker({}, fakeReg({ installing: worker('installing') }))
  await show()
  expect(screen.getByRole('status')).toHaveTextContent('Téléchargement de la nouvelle version…')
})

test('premier lancement (aucune version encore installée) : pas de bandeau', async () => {
  setServiceWorker(null)
  pwa.reg = fakeReg({ installing: worker('installing') })
  await show()
  expect(screen.queryByRole('status')).toBeNull()
})

test('nouvelle version prête : le bouton « Mettre à jour »', async () => {
  setServiceWorker({})
  pwa.needRefresh = true
  await show()
  expect(screen.getByRole('status')).toHaveTextContent('Nouvelle version disponible')
  expect(screen.getByRole('button', { name: 'Mettre à jour' })).toBeInTheDocument()
})

test('téléchargement terminé que la bibliothèque n’a pas suivi : le bouton apparaît quand même', async () => {
  setServiceWorker({})
  const sw = worker('installing')
  const reg = fakeReg({ installing: sw })
  pwa.reg = reg
  await show()
  await act(async () => {
    reg.installing = null
    reg.waiting = sw
    sw.state = 'installed'
    sw.dispatchEvent(new Event('statechange'))
  })
  expect(screen.getByRole('button', { name: 'Mettre à jour' })).toBeInTheDocument()
})

test('« Mettre à jour » : la nouvelle version prend la main, puis la page se recharge pour l’utiliser', async () => {
  const sw = setServiceWorker({})
  pwa.reg = fakeReg({ waiting: worker('installed') })
  await show()
  await userEvent.click(screen.getByRole('button', { name: 'Mettre à jour' }))
  expect(pwa.updateServiceWorker).toHaveBeenCalledTimes(1)
  expect(reloadPage).not.toHaveBeenCalled()
  sw.dispatchEvent(new Event('controllerchange'))
  expect(reloadPage).toHaveBeenCalledTimes(1)
})

test('« Mettre à jour » sur une page que l’appli ne contrôle pas encore : recharger suffit', async () => {
  setServiceWorker(null)
  pwa.needRefresh = true
  pwa.reg = fakeReg()
  await show()
  await userEvent.click(screen.getByRole('button', { name: 'Mettre à jour' }))
  expect(reloadPage).toHaveBeenCalledTimes(1)
  expect(pwa.updateServiceWorker).not.toHaveBeenCalled()
})
