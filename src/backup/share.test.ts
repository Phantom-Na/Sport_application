import { shareOrDownload } from './share'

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
  expect(await shareOrDownload(file())).toBe('shared')
  expect(nav.share).toHaveBeenCalledWith(expect.objectContaining({ title: 'Sauvegarde Sport' }))
})

test('partage annulé → cancelled', async () => {
  nav.canShare = () => true
  nav.share = vi.fn().mockRejectedValue(new DOMException('annulé', 'AbortError'))
  expect(await shareOrDownload(file())).toBe('cancelled')
})

test('pas de partage → téléchargement', async () => {
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  expect(await shareOrDownload(file())).toBe('downloaded')
  expect(click).toHaveBeenCalled()
})

test('partage refusé par le navigateur (NotAllowedError) → téléchargement à la place', async () => {
  nav.canShare = () => true
  nav.share = vi.fn().mockRejectedValue(new DOMException('refusé', 'NotAllowedError'))
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  expect(await shareOrDownload(file())).toBe('downloaded')
  expect(click).toHaveBeenCalled()
})
