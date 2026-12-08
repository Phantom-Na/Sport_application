import { watchForUpdates } from './updates'

type FakeWorker = EventTarget & { state: string }
const worker = (state = 'installing'): FakeWorker => Object.assign(new EventTarget(), { state })
const registration = () =>
  Object.assign(new EventTarget(), {
    update: vi.fn(async () => undefined),
    installing: null as FakeWorker | null,
    waiting: null as FakeWorker | null,
  })
const asReg = (r: ReturnType<typeof registration>) => r as unknown as ServiceWorkerRegistration
const setVisibility = (v: 'visible' | 'hidden') => Object.defineProperty(document, 'visibilityState', { value: v, configurable: true })
/** Une version déjà en place (contrôleur) : ce qui arrive ensuite est une mise à jour. */
const setController = (c: object | null) => Object.defineProperty(navigator, 'serviceWorker', { value: { controller: c }, configurable: true })
const returnToApp = () => document.dispatchEvent(new Event('visibilitychange'))
const watch = (reg: ReturnType<typeof registration>) => {
  const seen: (boolean | 'prête')[] = []
  const stop = watchForUpdates(asReg(reg), { downloading: (d) => seen.push(d), ready: () => seen.push('prête') })
  return { seen, stop }
}
/** Une nouvelle version commence à se télécharger. */
const startDownload = (reg: ReturnType<typeof registration>) => {
  const sw = worker()
  reg.installing = sw
  reg.dispatchEvent(new Event('updatefound'))
  return sw
}
const finish = (reg: ReturnType<typeof registration>, sw: FakeWorker, state: 'installed' | 'redundant') => {
  reg.installing = null
  if (state === 'installed') reg.waiting = sw
  sw.state = state
  sw.dispatchEvent(new Event('statechange'))
}

beforeEach(() => setController({}))
afterEach(() => {
  setVisibility('visible')
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

test("revenir dans l'appli cherche une nouvelle version (iPhone : l'appli reprend sans redémarrer)", () => {
  const reg = registration()
  const { stop } = watch(reg)
  setVisibility('hidden')
  returnToApp()
  expect(reg.update).not.toHaveBeenCalled()
  setVisibility('visible')
  returnToApp()
  expect(reg.update).toHaveBeenCalledTimes(1)
  stop()
  returnToApp()
  expect(reg.update).toHaveBeenCalledTimes(1)
})

test("une recherche qui échoue (hors ligne) ne fait pas planter l'appli", async () => {
  const reg = registration()
  reg.update.mockRejectedValueOnce(new Error('hors ligne'))
  const { stop } = watch(reg)
  returnToApp()
  await Promise.resolve()
  expect(reg.update).toHaveBeenCalledTimes(1)
  stop()
})

test('signale le téléchargement d’une nouvelle version, puis qu’elle est prête', () => {
  const reg = registration()
  const { seen } = watch(reg)
  const sw = startDownload(reg)
  expect(seen).toEqual([true])
  finish(reg, sw, 'installed')
  expect(seen).toEqual([true, false, 'prête'])
})

test('téléchargement interrompu, puis repris au retour suivant : la nouvelle version est bien annoncée prête', () => {
  const reg = registration()
  const { seen } = watch(reg)
  finish(reg, startDownload(reg), 'redundant')
  expect(seen).toEqual([true, false])
  returnToApp()
  finish(reg, startDownload(reg), 'installed')
  expect(seen.at(-1)).toBe('prête')
})

test('un téléchargement déjà en cours au lancement est signalé', () => {
  const reg = registration()
  reg.installing = worker()
  expect(watch(reg).seen).toEqual([true])
})

test('une version déjà téléchargée est annoncée prête, au lancement comme au retour dans l’appli', () => {
  const reg = registration()
  reg.waiting = worker('installed')
  expect(watch(reg).seen).toContain('prête')
  const reg2 = registration()
  const { seen } = watch(reg2)
  reg2.waiting = worker('installed')
  returnToApp()
  expect(seen).toContain('prête')
})

test('premier lancement (aucune version en place) : ni téléchargement ni mise à jour annoncés', () => {
  setController(null)
  const reg = registration()
  const { seen } = watch(reg)
  finish(reg, startDownload(reg), 'installed')
  expect(seen).toEqual([])
})

test('un signal de téléchargement resté allumé par erreur s’éteint au retour dans l’appli', () => {
  const reg = registration()
  reg.installing = worker()
  const { seen } = watch(reg)
  reg.installing = null // la fin du téléchargement a été manquée
  returnToApp()
  expect(seen).toEqual([true, false])
})

test('arrêter la surveillance coupe aussi le suivi du téléchargement en cours', () => {
  const reg = registration()
  const { seen, stop } = watch(reg)
  const sw = startDownload(reg)
  stop()
  finish(reg, sw, 'installed')
  expect(seen).toEqual([true])
})

describe('fréquence des recherches', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  const minutes = (n: number) => vi.advanceTimersByTime(n * 60_000)

  test('deux retours rapprochés : une seule recherche, au plus une toutes les 5 minutes', () => {
    const reg = registration()
    watch(reg)
    returnToApp()
    returnToApp()
    expect(reg.update).toHaveBeenCalledTimes(1)
    minutes(5)
    returnToApp()
    expect(reg.update).toHaveBeenCalledTimes(2)
  })

  test('une recherche échouée (hors ligne) ne retarde pas la suivante', async () => {
    const reg = registration()
    reg.update.mockRejectedValueOnce(new Error('hors ligne'))
    watch(reg)
    returnToApp()
    await vi.advanceTimersByTimeAsync(0)
    returnToApp()
    expect(reg.update).toHaveBeenCalledTimes(2)
  })

  test('le réseau revient : on cherche', () => {
    const reg = registration()
    watch(reg)
    window.dispatchEvent(new Event('online'))
    expect(reg.update).toHaveBeenCalledTimes(1)
  })

  test("appli laissée ouverte à l'écran : une recherche par heure, aucune en arrière-plan", () => {
    const reg = registration()
    const { stop } = watch(reg)
    minutes(60)
    expect(reg.update).toHaveBeenCalledTimes(1)
    setVisibility('hidden')
    minutes(60)
    expect(reg.update).toHaveBeenCalledTimes(1)
    setVisibility('visible')
    stop()
    minutes(120)
    window.dispatchEvent(new Event('online'))
    expect(reg.update).toHaveBeenCalledTimes(1)
  })
})
