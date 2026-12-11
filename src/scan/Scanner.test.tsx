import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Scanner from './Scanner'

type Found = { rawValue: string; format: string }[]
const detect = vi.fn<(v: HTMLVideoElement) => Promise<Found>>()
vi.mock('./detector', () => ({ createDetector: async () => ({ detect }) }))

function fakeStream() {
  const track = { stop: vi.fn() }
  return { track, stream: { getTracks: () => [track] } as unknown as MediaStream }
}

let getUserMedia: ReturnType<typeof vi.fn>
let visibility: DocumentVisibilityState = 'visible'

function setVisibility(v: DocumentVisibilityState) {
  visibility = v
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

beforeEach(() => {
  detect.mockReset()
  detect.mockResolvedValue([])
  getUserMedia = vi.fn(async () => fakeStream().stream)
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true })
  Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { get: () => 4, configurable: true })
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  visibility = 'visible'
  Object.defineProperty(document, 'visibilityState', { get: () => visibility, configurable: true })
})

afterEach(() => {
  vi.restoreAllMocks()
})

/** La caméra est ouverte avec un flux dont on garde la piste. */
function withStream() {
  const s = fakeStream()
  getUserMedia.mockResolvedValueOnce(s.stream)
  return s.track
}

test('ouverture, puis consigne de visée ; demande la caméra arrière sans le micro', async () => {
  render(<Scanner onCode={vi.fn()} onBack={vi.fn()} />)
  expect(screen.getByRole('heading', { level: 2, name: 'Scanner un code-barres' })).toBeInTheDocument()
  expect(screen.getByText('Ouverture de la caméra…')).toBeInTheDocument()
  expect(await screen.findByText('Vise le code-barres, à une vingtaine de centimètres.')).toBeInTheDocument()
  expect(getUserMedia).toHaveBeenCalledWith({
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false,
  })
})

test('code lu → onCode une seule fois, caméra arrêtée', async () => {
  const track = withStream()
  detect.mockResolvedValue([{ rawValue: '3017620422003', format: 'ean_13' }])
  const onCode = vi.fn()
  render(<Scanner onCode={onCode} onBack={vi.fn()} />)
  await waitFor(() => expect(onCode).toHaveBeenCalledWith('3017620422003'))
  expect(track.stop).toHaveBeenCalled()
  await new Promise((r) => setTimeout(r, 450))
  expect(onCode).toHaveBeenCalledTimes(1)
})

test('UPC-A lu → forme EAN-13', async () => {
  detect.mockResolvedValue([{ rawValue: '036000291452', format: 'upc_a' }])
  const onCode = vi.fn()
  render(<Scanner onCode={onCode} onBack={vi.fn()} />)
  await waitFor(() => expect(onCode).toHaveBeenCalledWith('0036000291452'))
})

test('code au contrôle faux ou format inconnu ignoré, la lecture continue', async () => {
  detect
    .mockResolvedValueOnce([{ rawValue: '3017620422004', format: 'ean_13' }])
    .mockResolvedValueOnce([{ rawValue: 'https://exemple.fr', format: 'qr_code' }])
    .mockResolvedValue([{ rawValue: '96385074', format: 'ean_8' }])
  const onCode = vi.fn()
  render(<Scanner onCode={onCode} onBack={vi.fn()} />)
  await waitFor(() => expect(onCode).toHaveBeenCalledWith('96385074'), { timeout: 2000 })
  expect(onCode).toHaveBeenCalledTimes(1)
  expect(detect.mock.calls.length).toBeGreaterThanOrEqual(3)
})

test('Retour arrête la caméra', async () => {
  const track = withStream()
  const onBack = vi.fn()
  render(<Scanner onCode={vi.fn()} onBack={onBack} />)
  await screen.findByText('Vise le code-barres, à une vingtaine de centimètres.')
  await userEvent.click(screen.getByRole('button', { name: 'Retour' }))
  expect(onBack).toHaveBeenCalled()
  expect(track.stop).toHaveBeenCalled()
})

test('démontage (Terminé) arrête la caméra', async () => {
  const track = withStream()
  const { unmount } = render(<Scanner onCode={vi.fn()} onBack={vi.fn()} />)
  await screen.findByText('Vise le code-barres, à une vingtaine de centimètres.')
  unmount()
  expect(track.stop).toHaveBeenCalled()
})

test('Retour pendant l’ouverture : la caméra qui arrive ensuite est aussitôt éteinte', async () => {
  const { track, stream } = fakeStream()
  let give!: (s: MediaStream) => void
  getUserMedia.mockReturnValueOnce(new Promise<MediaStream>((r) => (give = r)))
  const { unmount } = render(<Scanner onCode={vi.fn()} onBack={vi.fn()} />)
  unmount()
  await act(async () => give(stream))
  expect(track.stop).toHaveBeenCalled()
})

test('arrière-plan : caméra arrêtée ; retour au premier plan : rallumée', async () => {
  const first = withStream()
  const second = withStream()
  render(<Scanner onCode={vi.fn()} onBack={vi.fn()} />)
  await screen.findByText('Vise le code-barres, à une vingtaine de centimètres.')
  setVisibility('hidden')
  expect(first.stop).toHaveBeenCalled()
  setVisibility('visible')
  await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2))
  expect(second.stop).not.toHaveBeenCalled()
})

test('caméra refusée : message, saisie du numéro, Réessayer la caméra', async () => {
  getUserMedia.mockRejectedValueOnce(new DOMException('refus', 'NotAllowedError'))
  render(<Scanner onCode={vi.fn()} onBack={vi.fn()} />)
  expect(
    await screen.findByText(
      "L'appli n'a pas accès à la caméra. Tape le numéro écrit sous le code-barres, ou autorise la caméra pour cette appli puis réessaie.",
    ),
  ).toBeInTheDocument()
  expect(screen.getByLabelText('Numéro du code-barres')).toHaveAttribute('inputmode', 'numeric')
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer la caméra' }))
  expect(await screen.findByText('Vise le code-barres, à une vingtaine de centimètres.')).toBeInTheDocument()
  expect(getUserMedia).toHaveBeenCalledTimes(2)
})

test('sans caméra : indisponible, saisie du numéro', async () => {
  Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true })
  render(<Scanner onCode={vi.fn()} onBack={vi.fn()} />)
  expect(await screen.findByText('Caméra indisponible. Tape le numéro écrit sous le code-barres.')).toBeInTheDocument()
  expect(screen.getByLabelText('Numéro du code-barres')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Réessayer la caméra' })).toBeNull()
})

test('autre erreur de la caméra : indisponible', async () => {
  getUserMedia.mockRejectedValueOnce(new DOMException('occupée', 'NotReadableError'))
  render(<Scanner onCode={vi.fn()} onBack={vi.fn()} />)
  expect(await screen.findByText('Caméra indisponible. Tape le numéro écrit sous le code-barres.')).toBeInTheDocument()
})

test('Taper le numéro arrête la caméra ; numéro avec espaces accepté, numéro faux refusé', async () => {
  const track = withStream()
  const onCode = vi.fn()
  render(<Scanner onCode={onCode} onBack={vi.fn()} />)
  await screen.findByText('Vise le code-barres, à une vingtaine de centimètres.')
  await userEvent.click(screen.getByRole('button', { name: 'Taper le numéro' }))
  expect(track.stop).toHaveBeenCalled()
  const input = screen.getByLabelText('Numéro du code-barres')
  await userEvent.type(input, '3017620422004')
  await userEvent.click(screen.getByRole('button', { name: 'Chercher' }))
  expect(screen.getByText("Ce numéro n'est pas valide : vérifie les chiffres sous le code-barres.")).toBeInTheDocument()
  expect(onCode).not.toHaveBeenCalled()
  await userEvent.clear(input)
  await userEvent.type(input, ' 3017620 422003 ')
  await userEvent.click(screen.getByRole('button', { name: 'Chercher' }))
  expect(onCode).toHaveBeenCalledWith('3017620422003')
})
