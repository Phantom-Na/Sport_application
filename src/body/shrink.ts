import { FULL_MAX, fitWithin, JPEG_QUALITY, THUMB_MAX } from './photos'

/** L'image décodée par le navigateur (Safari y applique l'orientation de la photo de l'iPhone). */
function decode(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => (img.naturalWidth > 0 && img.naturalHeight > 0 ? resolve(img) : reject(new Error('image vide')))
    img.onerror = () => reject(new Error('image illisible'))
    img.src = url
  })
}

/** L'image redessinée pour que son grand côté tienne dans `max`, en JPEG. */
function draw(img: HTMLImageElement, max: number): string {
  const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, max)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canevas indisponible')
  // Réduction forte (jusqu'à 17 fois pour la vignette) : Safari lisse « bas » par défaut, ce qui crénelle les détails fins.
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, width, height)
  const data = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
  // Safari garde la mémoire d'un canevas tant qu'il a une taille : on la rend tout de suite.
  canvas.width = 0
  canvas.height = 0
  if (!data.startsWith('data:image/jpeg')) throw new Error('export JPEG impossible')
  return data
}

/** La photo choisie, réduite : l'image en grand (1 080 px) et la vignette (240 px). Rejette si l'image ne se lit pas. */
export async function readPhoto(file: File): Promise<{ data: string; thumb: string }> {
  const url = URL.createObjectURL(file)
  try {
    const img = await decode(url)
    return { data: draw(img, FULL_MAX), thumb: draw(img, THUMB_MAX) }
  } finally {
    URL.revokeObjectURL(url)
  }
}
