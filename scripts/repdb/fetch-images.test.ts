// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GROUPS, variantImages } from '../../src/programme/exercises'
import { EXOS_DIR, fetchImages, sha256, type ImageLock } from './fetch-images'
import lock from './images.lock.json'

const bytes = new TextEncoder().encode('image')
const tiny: ImageLock = { source: 'https://exemple.test/depot', commit: 'abc123', files: { 'a-start.webp': sha256(bytes) } }

test('images.lock.json liste exactement les images des exercices', () => {
  const used = GROUPS.flatMap((g) => g.exercises.flatMap((e) => e.variants.flatMap((v) => variantImages(v))))
  expect(Object.keys(lock.files).map((f) => `exos/${f}`).sort()).toEqual([...new Set(used)].sort())
  expect(lock.commit).toMatch(/^[0-9a-f]{40}$/)
})

test('télécharge les images manquantes depuis la version figée, puis ne retélécharge pas', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'exos-'))
  const urls: string[] = []
  const get = async (url: string) => (urls.push(url), bytes)
  expect(await fetchImages(tiny, dir, get)).toBe(1)
  expect(urls).toEqual(['https://exemple.test/depot/abc123/images/flat/a-start.webp'])
  expect(await readFile(join(dir, 'a-start.webp'))).toEqual(Buffer.from(bytes))
  expect(await fetchImages(tiny, dir, get)).toBe(0)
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

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

test("les images vont toujours dans public/exos à la racine, d'où que le script soit lancé", () => {
  expect(resolve(EXOS_DIR)).toBe(join(root, 'public', 'exos'))
})

test('git ignore toute image webp, même écrite ailleurs par erreur', () => {
  for (const f of ['public/exos/bench-press-start.webp', 'scripts/public/exos/bench-press-start.webp', 'src/bench-press-peak.webp']) {
    expect(() => execFileSync('git', ['check-ignore', '-q', f], { cwd: root }), f).not.toThrow()
  }
})
