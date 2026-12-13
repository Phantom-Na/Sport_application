import { readPhoto } from './shrink'

/** Image décodée à la demande : 12 Mpx par défaut, ou illisible. */
class FakeImage {
  static fail = false
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  naturalWidth = 4032
  naturalHeight = 3024
  set src(_url: string) {
    queueMicrotask(() => (FakeImage.fail ? this.onerror?.() : this.onload?.()))
  }
}

interface Draw {
  size: [number, number]
  canvas: [number, number]
  smoothing: boolean
  quality: string
}
let draws: Draw[]
const photo = () => new File(['x'], 'a.jpg', { type: 'image/jpeg' })

beforeEach(() => {
  draws = []
  FakeImage.fail = false
  vi.stubGlobal('Image', FakeImage)
  URL.createObjectURL = vi.fn(() => 'blob:photo')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    const canvas = this
    const ctx = {
      imageSmoothingEnabled: true,
      imageSmoothingQuality: 'low',
      drawImage(_img: unknown, _x: number, _y: number, w: number, h: number) {
        draws.push({ size: [w, h], canvas: [canvas.width, canvas.height], smoothing: ctx.imageSmoothingEnabled, quality: ctx.imageSmoothingQuality })
      },
    }
    return ctx
  } as unknown as HTMLCanvasElement['getContext'])
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (this: HTMLCanvasElement) {
    return `data:image/jpeg;base64,${this.width}x${this.height}`
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('12 Mpx : grand 1 080 × 810, vignette 240 × 180, lissage de haute qualité, adresse libérée', async () => {
  expect(await readPhoto(photo())).toEqual({ data: 'data:image/jpeg;base64,1080x810', thumb: 'data:image/jpeg;base64,240x180' })
  expect(draws).toEqual([
    { size: [1080, 810], canvas: [1080, 810], smoothing: true, quality: 'high' },
    { size: [240, 180], canvas: [240, 180], smoothing: true, quality: 'high' },
  ])
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo')
})

test('image illisible : rejet, adresse libérée quand même', async () => {
  FakeImage.fail = true
  await expect(readPhoto(photo())).rejects.toThrow()
  expect(draws).toEqual([])
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo')
})
