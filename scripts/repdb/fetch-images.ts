// Télécharge les images RepDB des exercices dans public/exos/, depuis une version figée du dépôt RepDB,
// et vérifie l'empreinte SHA-256 de chacune (images.lock.json).
// La licence gratuite de RepDB interdit de republier ses images comme une collection : elles ne vont donc
// pas dans notre dépôt public (public/exos/ est ignoré par git), seulement dans le site construit.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export interface ImageLock {
  /** Adresse des fichiers bruts du dépôt RepDB, sans version. */
  source: string
  /** Version figée du dépôt RepDB. */
  commit: string
  /** Nom de fichier → empreinte SHA-256 attendue. */
  files: Record<string, string>
}

const SAFE_NAME = /^[a-z0-9-]+-(start|peak)\.webp$/

export const sha256 = (data: Uint8Array): string => createHash('sha256').update(data).digest('hex')

async function httpGet(url: string): Promise<Uint8Array> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`${url} : HTTP ${res.status}`)
      return new Uint8Array(await res.arrayBuffer())
    } catch (e) {
      if (attempt === 3) throw e
      await new Promise((r) => setTimeout(r, 1000 * attempt))
    }
  }
}

/** Télécharge chaque image absente ou différente de l'attendue ; renvoie le nombre d'images téléchargées. */
export async function fetchImages(lock: ImageLock, outDir: string, get: (url: string) => Promise<Uint8Array> = httpGet): Promise<number> {
  await mkdir(outDir, { recursive: true })
  let downloaded = 0
  for (const [name, hash] of Object.entries(lock.files)) {
    if (!SAFE_NAME.test(name)) throw new Error(`Nom d'image refusé : ${name}`)
    const dest = join(outDir, name)
    const existing = await readFile(dest).catch(() => null)
    if (existing && sha256(existing) === hash) continue
    const data = await get(`${lock.source}/${lock.commit}/images/flat/${name}`)
    if (sha256(data) !== hash) throw new Error(`Image ${name} : empreinte inattendue, image refusée`)
    await writeFile(dest, data)
    downloaded++
  }
  return downloaded
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { default: lock } = await import('./images.lock.json', { with: { type: 'json' } })
  const n = await fetchImages(lock, 'public/exos')
  console.log(`Images des exercices : ${n} téléchargée(s), ${Object.keys(lock.files).length} au total.`)
}
