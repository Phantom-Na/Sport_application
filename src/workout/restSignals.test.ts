import { act, renderHook } from '@testing-library/react'

type Signals = typeof import('./restSignals')
// Le contexte audio est gardé au niveau du module : chaque test repart d'un module neuf.
const load = async (): Promise<Signals> => {
  vi.resetModules()
  return import('./restSignals')
}

let visibility: DocumentVisibilityState = 'visible'
beforeAll(() => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility }))
afterEach(() => {
  visibility = 'visible'
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'wakeLock')
  Reflect.deleteProperty(navigator, 'audioSession')
})

function stubWakeLock(request = vi.fn(async () => ({ release: vi.fn(async () => {}) }))) {
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
  return request
}
const flush = () => act(async () => {})

test('useWakeLock garde l’écran allumé tant qu’il est actif, puis le libère', async () => {
  const { useWakeLock } = await load()
  const request = stubWakeLock()
  const { rerender } = renderHook(({ on }) => useWakeLock(on), { initialProps: { on: true } })
  await flush()
  expect(request).toHaveBeenCalledTimes(1)
  expect(request).toHaveBeenCalledWith('screen')
  const sentinel = await request.mock.results[0].value
  rerender({ on: false })
  await flush()
  expect(sentinel.release).toHaveBeenCalledTimes(1)
})

test('useWakeLock redemande l’écran allumé au retour dans l’appli', async () => {
  const { useWakeLock } = await load()
  const request = stubWakeLock()
  renderHook(() => useWakeLock(true))
  await flush()
  visibility = 'hidden'
  document.dispatchEvent(new Event('visibilitychange'))
  await flush()
  expect(request).toHaveBeenCalledTimes(1)
  visibility = 'visible'
  document.dispatchEvent(new Event('visibilitychange'))
  await flush()
  expect(request).toHaveBeenCalledTimes(2)
})

test('useWakeLock ne fait rien quand il est inactif, sans prise en charge ou en cas de refus', async () => {
  const { useWakeLock } = await load()
  const request = stubWakeLock()
  renderHook(() => useWakeLock(false))
  await flush()
  expect(request).not.toHaveBeenCalled()
  stubWakeLock(vi.fn(async () => Promise.reject(new Error('refusé'))))
  const refused = renderHook(() => useWakeLock(true))
  await flush()
  refused.unmount()
  Reflect.deleteProperty(navigator, 'wakeLock')
  const missing = renderHook(() => useWakeLock(true))
  await flush()
  missing.unmount()
})

test('beep sans son préparé ni AudioContext : rien, sans erreur', async () => {
  const { beep, primeSound } = await load()
  vi.stubGlobal('AudioContext', undefined)
  expect(() => beep()).not.toThrow()
  expect(() => primeSound()).not.toThrow()
  expect(() => beep()).not.toThrow()
})

function fakeContext(state: string) {
  const started: number[] = []
  const created = vi.fn()
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() })
  class FakeContext {
    state = state
    currentTime = 10
    destination = {}
    resume = vi.fn(async () => {})
    constructor() {
      created(this)
    }
    createOscillator = () => ({ frequency: param(), type: '', connect: (n: unknown) => n, start: (t: number) => started.push(t), stop: vi.fn() })
    createGain = () => ({ gain: param(), connect: (n: unknown) => n })
  }
  vi.stubGlobal('AudioContext', FakeContext)
  return { started, created }
}

test('son suspendu (iPhone après une autre appli) : pas de bip mis en attente, on tente de relancer', async () => {
  const { beep, primeSound } = await load()
  const { started, created } = fakeContext('interrupted')
  primeSound()
  const ctx = created.mock.calls[0][0]
  ctx.resume.mockClear()
  beep()
  expect(started).toHaveLength(0)
  expect(ctx.resume).toHaveBeenCalled()
})

test('usePrimeOnTouch prépare le son au premier toucher n’importe où sur l’écran', async () => {
  const { usePrimeOnTouch } = await load()
  const { created } = fakeContext('running')
  const { unmount } = renderHook(() => usePrimeOnTouch())
  expect(created).not.toHaveBeenCalled()
  document.dispatchEvent(new Event('touchend'))
  expect(created).toHaveBeenCalledTimes(1)
  unmount()
})

test('primeSound prépare le son (mode ambiant, qui suit le silencieux) ; beep joue deux bips', async () => {
  const { beep, primeSound } = await load()
  const started: number[] = []
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() })
  class FakeContext {
    state = 'running'
    currentTime = 10
    destination = {}
    resume = vi.fn(async () => {})
    createOscillator = () => ({ frequency: param(), type: '', connect: (n: unknown) => n, start: (t: number) => started.push(t), stop: vi.fn() })
    createGain = () => ({ gain: param(), connect: (n: unknown) => n })
  }
  vi.stubGlobal('AudioContext', FakeContext)
  Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { type: 'auto' } })
  primeSound()
  expect((navigator as unknown as { audioSession: { type: string } }).audioSession.type).toBe('ambient')
  beep()
  expect(started).toHaveLength(2)
  expect(started[1]).toBeGreaterThan(started[0])
})
