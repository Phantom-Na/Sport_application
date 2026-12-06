// Télécharge les images RepDB des exercices dans public/exos/, depuis une version figée du dépôt RepDB,
// et vérifie l'empreinte SHA-256 de chacune (images.lock.json).
// La licence gratuite de RepDB interdit de republier ses images comme une collection : elles ne vont donc
// pas dans notre dépôt public (public/exos/ est ignoré par git), seulement dans le site construit.
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export interface ImageLock {
  /** Adresse des fichiers bruts du dépôt RepDB, sans version. */
  source: string
  /** Version figée du dépôt RepDB. */
  commit: string
  /** Nom de fichier → empreinte SHA-256 attendue. */
  files: Record<string, string>
}

const SAFE_NAME = /^[a-z0-9-]+-(start|peak|main)\.webp$/

/** public/exos/ à la racine du projet, quel que soit le dossier d'où le script est lancé. */
export const EXOS_DIR = fileURLToPath(new URL('../../public/exos/', import.meta.url))

export const sha256 = (data: Uint8Array): string => createHash('sha256').update(data).digest('hex')

/** Télécharge un fichier ; abandonne une tentative au bout de timeoutMs, réessaie jusqu'à `attempts` fois. */
export async function httpGet(url: string, { timeoutMs = 30_000, attempts = 3 } = {}): Promise<Uint8Array> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
      if (!res.ok) throw new Error(`${url} : HTTP ${res.status}`)
      return new Uint8Array(await res.arrayBuffer())
    } catch (e) {
      if (attempt >= attempts) throw e
      await new Promise((r) => setTimeout(r, 1000 * attempt))
    }
  }
}

/**
 * Met public/exos/ en accord avec la liste : télécharge chaque image absente ou différente de l'attendue
 * (`concurrency` à la fois) et retire les anciennes images .webp qui n'y sont plus.
 */
export async function fetchImages(
  lock: ImageLock,
  outDir: string,
  get: (url: string) => Promise<Uint8Array> = httpGet,
  concurrency = 8,
): Promise<{ downloaded: number; removed: number }> {
  const entries = Object.entries(lock.files)
  for (const [name] of entries) if (!SAFE_NAME.test(name)) throw new Error(`Nom d'image refusé : ${name}`)
  await mkdir(outDir, { recursive: true })

  let removed = 0
  for (const name of await readdir(outDir)) {
    if (name.endsWith('.webp') && !(name in lock.files)) {
      await unlink(join(outDir, name))
      removed++
    }
  }

  let downloaded = 0
  let next = 0
  const worker = async () => {
    while (next < entries.length) {
      const [name, hash] = entries[next++]
      const dest = join(outDir, name)
      const existing = await readFile(dest).catch(() => null)
      if (existing && sha256(existing) === hash) continue
      const data = await get(`${lock.source}/${lock.commit}/images/flat/${name}`)
      if (sha256(data) !== hash) throw new Error(`Image ${name} : empreinte inattendue, image refusée`)
      await writeFile(dest, data)
      downloaded++
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, entries.length) }, worker))
  return { downloaded, removed }
}
