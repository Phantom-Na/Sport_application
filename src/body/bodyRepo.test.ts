import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { deleteMeasurement, deletePhoto, getPhotoFile, listMeasurements, listPhotos, photosBytes, putPhoto, saveMeasurement } from './bodyRepo'

beforeEach(resetDb)

test('une fiche par date : la seconde remplace la première, même id', async () => {
  await saveMeasurement('2026-12-12', { bras: 36 })
  const [first] = await listMeasurements()
  await saveMeasurement('2026-12-12', { taille: 82 })
  expect(await listMeasurements()).toEqual([{ id: first.id, date: '2026-12-12', cm: { taille: 82 } }])
})

test('fiches rangées par date', async () => {
  await saveMeasurement('2026-12-12', { bras: 36 })
  await saveMeasurement('2026-11-01', { bras: 35 })
  expect((await listMeasurements()).map((m) => m.date)).toEqual(['2026-11-01', '2026-12-12'])
})

test('fiche sans valeur : rien n’est écrit, une fiche existante reste', async () => {
  await saveMeasurement('2026-12-12', {})
  expect(await listMeasurements()).toEqual([])
  await saveMeasurement('2026-12-12', { cou: 40 })
  await saveMeasurement('2026-12-12', {})
  expect((await listMeasurements()).map((m) => m.cm)).toEqual([{ cou: 40 }])
})

test('suppression d’une fiche', async () => {
  await saveMeasurement('2026-12-12', { bras: 36 })
  const [m] = await listMeasurements()
  await deleteMeasurement(m.id)
  expect(await listMeasurements()).toEqual([])
})

test('photo remplacée : une seule ligne dans chaque table', async () => {
  await putPhoto('2026-12-12', 'face', { data: 'data:image/jpeg;base64,AAAA', thumb: 't1' })
  const id = await putPhoto('2026-12-12', 'face', { data: 'data:image/jpeg;base64,BBBBBB', thumb: 't2' })
  expect((await listPhotos()).map((p) => [p.id, p.thumb, p.bytes])).toEqual([[id, 't2', 29]])
  expect((await db.photoFiles.toArray()).map((f) => f.id)).toEqual([id])
  expect(await getPhotoFile(id)).toEqual({ id, data: 'data:image/jpeg;base64,BBBBBB' })
})

test('autre pose ou autre date : la photo existante reste', async () => {
  await putPhoto('2026-12-12', 'face', { data: 'a', thumb: 'a' })
  await putPhoto('2026-12-12', 'dos', { data: 'b', thumb: 'b' })
  await putPhoto('2026-12-13', 'face', { data: 'c', thumb: 'c' })
  expect(await db.photos.count()).toBe(3)
  expect(await db.photoFiles.count()).toBe(3)
})

test('deux ajouts en même temps pour la même date et pose : une seule photo, aucun fichier orphelin', async () => {
  await Promise.all([putPhoto('2026-12-12', 'dos', { data: 'a', thumb: 'a' }), putPhoto('2026-12-12', 'dos', { data: 'b', thumb: 'b' })])
  const photos = await listPhotos()
  expect(photos).toHaveLength(1)
  expect((await db.photoFiles.toArray()).map((f) => f.id)).toEqual([photos[0].id])
})

test('suppression : les deux tables', async () => {
  const id = await putPhoto('2026-12-12', 'profil', { data: 'x', thumb: 'y' })
  await deletePhoto(id)
  expect(await db.photos.count()).toBe(0)
  expect(await db.photoFiles.count()).toBe(0)
})

test('photosBytes additionne les tailles des images en grand', async () => {
  expect(await photosBytes()).toBe(0)
  await putPhoto('2026-12-12', 'face', { data: 'abc', thumb: 't' })
  await putPhoto('2026-12-12', 'dos', { data: 'abcde', thumb: 't' })
  expect(await photosBytes()).toBe(8)
})
