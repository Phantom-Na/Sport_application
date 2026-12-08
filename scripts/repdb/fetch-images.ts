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

/** Erreur HTTP ; `retryAfterMs` : délai demandé par le serveur avant de réessayer (refus 429 ou 503). */
class HttpError extends Error {
  constructor(message: string, readonly retryAfterMs?: number) {
    super(message)
  }
}

/** Délai « Retry-After » en secondes (plafonné à une minute), pour un refus 429 ou 503 ; sinon rien. */
function retryAfter(res: Response): number | undefined {
  if (res.status !== 429 && res.status !== 503) return undefined
  const seconds = Number(res.headers.get('retry-after'))
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 60) * 1000 : undefined
}

/**
 * Télécharge un fichier ; abandonne une tentative au bout de timeoutMs et réessaie jusqu'à `attempts` fois,
 * après le délai demandé par le serveur s'il en donne un, sinon après retryDelayMs × numéro de la tentative.
 */
export async function httpGet(url: string, { timeoutMs = 30_000, attempts = 4, retryDelayMs = 1000 } = {}): Promise<Uint8Array> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
      if (!res.ok) throw new HttpError(`${url} : HTTP ${res.status}`, retryAfter(res))
      return new Uint8Array(await res.arrayBuffer())
    } catch (e) {
      if (attempt >= attempts) throw e
      const wait = (e instanceof HttpError && e.retryAfterMs) || retryDelayMs * attempt
      await new Promise((r) => setTimeout(r, wait))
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
  let failed = false // une erreur arrête aussi les autres téléchargements
  const worker = async () => {
    while (!failed && next < entries.length) {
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
  const run = () =>
    worker().catch((e: unknown) => {
      failed = true
      throw e
    })
  await Promise.all(Array.from({ length: Math.min(concurrency, entries.length) }, run))
  return { downloaded, removed }
}
