import { watchForUpdates } from './updates'

type FakeWorker = EventTarget & { state: string }
const worker = (): FakeWorker => Object.assign(new EventTarget(), { state: 'installing' })
const registration = () =>
  Object.assign(new EventTarget(), { update: vi.fn(async () => undefined), installing: null as FakeWorker | null })
const setVisibility = (v: 'visible' | 'hidden') => Object.defineProperty(document, 'visibilityState', { value: v, configurable: true })
const asReg = (r: ReturnType<typeof registration>) => r as unknown as ServiceWorkerRegistration

afterEach(() => setVisibility('visible'))

test("revenir dans l'appli cherche une nouvelle version (iPhone : l'appli reprend sans redémarrer)", () => {
  const reg = registration()
  const stop = watchForUpdates(asReg(reg), () => {})
  setVisibility('hidden')
  document.dispatchEvent(new Event('visibilitychange'))
  expect(reg.update).not.toHaveBeenCalled()
  setVisibility('visible')
  document.dispatchEvent(new Event('visibilitychange'))
  expect(reg.update).toHaveBeenCalledTimes(1)
  stop()
  document.dispatchEvent(new Event('visibilitychange'))
  expect(reg.update).toHaveBeenCalledTimes(1)
})

test("une recherche qui échoue (hors ligne) ne fait pas planter l'appli", async () => {
  const reg = registration()
  reg.update.mockRejectedValueOnce(new Error('hors ligne'))
  const stop = watchForUpdates(asReg(reg), () => {})
  document.dispatchEvent(new Event('visibilitychange'))
  await Promise.resolve()
  stop()
})

test('signale le téléchargement d’une nouvelle version, jusqu’à ce qu’elle soit prête', () => {
  const reg = registration()
  const seen: boolean[] = []
  const stop = watchForUpdates(asReg(reg), (d) => seen.push(d))
  const sw = worker()
  reg.installing = sw
  reg.dispatchEvent(new Event('updatefound'))
  expect(seen).toEqual([true])
  sw.state = 'installed'
  sw.dispatchEvent(new Event('statechange'))
  expect(seen).toEqual([true, false])
  stop()
})

test('un téléchargement interrompu éteint le signal', () => {
  const reg = registration()
  const seen: boolean[] = []
  watchForUpdates(asReg(reg), (d) => seen.push(d))
  const sw = worker()
  reg.installing = sw
  reg.dispatchEvent(new Event('updatefound'))
  sw.state = 'redundant'
  sw.dispatchEvent(new Event('statechange'))
  expect(seen).toEqual([true, false])
})

test('un téléchargement déjà en cours au lancement est signalé', () => {
  const reg = registration()
  reg.installing = worker()
  const seen: boolean[] = []
  watchForUpdates(asReg(reg), (d) => seen.push(d))
  expect(seen).toEqual([true])
})
