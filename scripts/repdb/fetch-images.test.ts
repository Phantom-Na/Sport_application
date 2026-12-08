// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EXERCISES, exerciseImages } from '../../src/programme/exercises'
import { EXOS_DIR, fetchImages, httpGet, sha256, type ImageLock } from './fetch-images'
import lock from './images.lock.json'

const bytes = new TextEncoder().encode('image')
const tiny: ImageLock = { source: 'https://exemple.test/depot', commit: 'abc123', files: { 'a-start.webp': sha256(bytes) } }

test('images.lock.json liste exactement les images des exercices', () => {
  const used = EXERCISES.flatMap(exerciseImages)
  expect(used).toHaveLength(1231)
  expect(Object.keys(lock.files).map((f) => `exos/${f}`).sort()).toEqual([...new Set(used)].sort())
  expect(lock.commit).toMatch(/^[0-9a-f]{40}$/)
})

test('télécharge les images manquantes depuis la version figée, puis ne retélécharge pas', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'exos-'))
  const urls: string[] = []
  const get = async (url: string) => (urls.push(url), bytes)
  expect(await fetchImages(tiny, dir, get)).toEqual({ downloaded: 1, removed: 0 })
  expect(urls).toEqual(['https://exemple.test/depot/abc123/images/flat/a-start.webp'])
  expect(await readFile(join(dir, 'a-start.webp'))).toEqual(Buffer.from(bytes))
  expect(await fetchImages(tiny, dir, get)).toEqual({ downloaded: 0, removed: 0 })
  expect(urls).toHaveLength(1)
})

test("refuse une image dont l'empreinte ne correspond pas, sans l'écrire", async () => {
  const dir = await mkdtemp(join(tmpdir(), 'exos-'))
  await expect(fetchImages(tiny, dir, async () => new TextEncoder().encode('autre'))).rejects.toThrow('a-start.webp')
  expect(await readdir(dir)).toEqual([])
})

test('refuse un nom de fichier qui sortirait du dossier', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'exos-'))
  const bad: ImageLock = { ...tiny, files: { '../evil.webp': sha256(bytes) } }
  await expect(fetchImages(bad, dir, async () => bytes)).rejects.toThrow('../evil.webp')
})

test("accepte les exercices à image unique (-main)", async () => {
  const dir = await mkdtemp(join(tmpdir(), 'exos-'))
  const one: ImageLock = { ...tiny, files: { 'savasana-main.webp': sha256(bytes) } }
  expect(await fetchImages(one, dir, async () => bytes)).toEqual({ downloaded: 1, removed: 0 })
})

test("retire les anciennes images qui ne sont plus dans la liste, et rien d'autre", async () => {
  const dir = await mkdtemp(join(tmpdir(), 'exos-'))
  await writeFile(join(dir, 'ancien-start.webp'), bytes)
  await writeFile(join(dir, 'LISEZMOI.txt'), 'garde-moi')
  expect(await fetchImages(tiny, dir, async () => bytes)).toEqual({ downloaded: 1, removed: 1 })
  expect((await readdir(dir)).sort()).toEqual(['LISEZMOI.txt', 'a-start.webp'])
})

test('télécharge plusieurs images en parallèle, sans dépasser la limite', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'exos-'))
  const files = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`e${i}-start.webp`, sha256(bytes)]))
  let inFlight = 0
  let maxInFlight = 0
  const get = async () => {
    maxInFlight = Math.max(maxInFlight, ++inFlight)
    await new Promise((r) => setTimeout(r, 5))
    inFlight--
    return bytes
  }
  expect(await fetchImages({ ...tiny, files }, dir, get, 4)).toEqual({ downloaded: 20, removed: 0 })
  expect(maxInFlight).toBe(4)
})

test("abandonne un serveur qui ne répond pas au lieu d'attendre indéfiniment", async () => {
  const server = createServer(() => {}) // ne répond jamais
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const { port } = server.address() as AddressInfo
  try {
    await expect(httpGet(`http://127.0.0.1:${port}/x.webp`, { timeoutMs: 200, attempts: 1 })).rejects.toThrow()
  } finally {
    server.closeAllConnections()
    server.close()
  }
}, 5000)

test("après une erreur, les autres téléchargements s'arrêtent au lieu de continuer la liste", async () => {
  const dir = await mkdtemp(join(tmpdir(), 'exos-'))
  const files = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`e${i}-start.webp`, sha256(bytes)]))
  let calls = 0
  const get = async () => {
    if (++calls === 1) throw new Error('réseau coupé')
    await new Promise((r) => setTimeout(r, 5))
    return bytes
  }
  await expect(fetchImages({ ...tiny, files }, dir, get, 2)).rejects.toThrow('réseau coupé')
  await new Promise((r) => setTimeout(r, 50)) // le temps que l'autre téléchargement en cours se termine
  expect(calls).toBe(2)
})

test('un refus « trop de demandes » (429) attend le délai indiqué par le serveur, puis réessaie', async () => {
  let n = 0
  const server = createServer((_req, res) => {
    if (++n === 1) {
      res.writeHead(429, { 'Retry-After': '2' })
      res.end()
    } else res.end('image')
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const { port } = server.address() as AddressInfo
  try {
    const t0 = Date.now()
    const data = await httpGet(`http://127.0.0.1:${port}/x.webp`, { attempts: 2, retryDelayMs: 10 })
    expect(new TextDecoder().decode(data)).toBe('image')
    expect(Date.now() - t0).toBeGreaterThanOrEqual(1950)
  } finally {
    server.close()
  }
}, 10000)

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

test("les images vont toujours dans public/exos à la racine, d'où que le script soit lancé", () => {
  expect(resolve(EXOS_DIR)).toBe(join(root, 'public', 'exos'))
})

test('git ignore toute image webp, même écrite ailleurs par erreur', () => {
  for (const f of ['public/exos/bench-press-start.webp', 'scripts/public/exos/bench-press-start.webp', 'src/bench-press-peak.webp']) {
    expect(() => execFileSync('git', ['check-ignore', '-q', f], { cwd: root }), f).not.toThrow()
  }
})
