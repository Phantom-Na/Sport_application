import { downloadFile, shareFile } from './share'

const file = () => new File(['{}'], 'sport-sauvegarde-2026-12-03.json', { type: 'application/json' })
const nav = navigator as unknown as { canShare?: unknown; share?: unknown }

afterEach(() => {
  delete nav.canShare
  delete nav.share
  vi.restoreAllMocks()
})

test('partage disponible et réussi → shared', async () => {
  nav.canShare = () => true
  nav.share = vi.fn().mockResolvedValue(undefined)
  expect(await shareFile(file())).toBe('shared')
  expect(nav.share).toHaveBeenCalledWith(expect.objectContaining({ title: 'Sauvegarde Sport' }))
})

test('partage annulé → cancelled', async () => {
  nav.canShare = () => true
  nav.share = vi.fn().mockRejectedValue(new DOMException('annulé', 'AbortError'))
  expect(await shareFile(file())).toBe('cancelled')
})

test('pas de partage de fichier → unsupported', async () => {
  expect(await shareFile(file())).toBe('unsupported')
  nav.canShare = () => false
  nav.share = vi.fn()
  expect(await shareFile(file())).toBe('unsupported')
  expect(nav.share).not.toHaveBeenCalled()
})

test('partage refusé (NotAllowedError) → refused, aucun téléchargement', async () => {
  nav.canShare = () => true
  nav.share = vi.fn().mockRejectedValue(new DOMException('refusé', 'NotAllowedError'))
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  expect(await shareFile(file())).toBe('refused')
  expect(click).not.toHaveBeenCalled()
})

test('autre erreur du partage → refused', async () => {
  nav.canShare = () => true
  nav.share = vi.fn().mockRejectedValue(new TypeError('bizarre'))
  expect(await shareFile(file())).toBe('refused')
})

test('téléchargement : lien au nom du fichier, adresse libérée ensuite', async () => {
  vi.useFakeTimers()
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
  let download = ''
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    download = this.download
  })
  downloadFile(file())
  expect(click).toHaveBeenCalled()
  expect(download).toBe('sport-sauvegarde-2026-12-03.json')
  vi.advanceTimersByTime(1000)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x')
  vi.useRealTimers()
})
