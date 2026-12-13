import { db } from '../db/db'
import type { Measurement, PhotoFile, PhotoPose, ProgressPhoto } from '../db/types'

/** Une fiche par date : l'écriture remplace celle de cette date (même id). Sans aucune valeur, rien n'est écrit. */
export async function saveMeasurement(date: string, cm: Measurement['cm']): Promise<void> {
  if (Object.keys(cm).length === 0) return
  await db.transaction('rw', db.measurements, async () => {
    const existing = await db.measurements.where('date').equals(date).first()
    await db.measurements.put({ id: existing?.id ?? crypto.randomUUID(), date, cm })
  })
}

/** Date de la dernière fiche, pour la ligne du profil. */
export async function latestMeasurementDate(): Promise<string | undefined> {
  return (await db.measurements.orderBy('date').last())?.date
}

/** Nombre de dates qui ont des photos, sans lire les vignettes. */
export async function photoDateCount(): Promise<number> {
  return (await db.photos.orderBy('date').uniqueKeys()).length
}

export async function deleteMeasurement(id: string): Promise<void> {
  await db.measurements.delete(id)
}

export async function listMeasurements(): Promise<Measurement[]> {
  return db.measurements.orderBy('date').toArray()
}

/**
 * Ajoute la photo de cette date et de cette pose, à la place de celle qui y était : la vignette et l'image en grand
 * dans une même transaction, pour qu'aucune image ne reste sans sa photo.
 */
export async function putPhoto(date: string, pose: PhotoPose, image: { data: string; thumb: string }): Promise<string> {
  const id = crypto.randomUUID()
  await db.transaction('rw', db.photos, db.photoFiles, async () => {
    const previous = (await db.photos.where('date').equals(date).toArray()).filter((p) => p.pose === pose).map((p) => p.id)
    await db.photos.bulkDelete(previous)
    await db.photoFiles.bulkDelete(previous)
    await db.photos.add({ id, date, pose, thumb: image.thumb, bytes: image.data.length })
    await db.photoFiles.add({ id, data: image.data })
  })
  return id
}

export async function deletePhoto(id: string): Promise<void> {
  await db.transaction('rw', db.photos, db.photoFiles, async () => {
    await db.photos.delete(id)
    await db.photoFiles.delete(id)
  })
}

/** Les photos sans leurs images en grand (vignettes seulement), par date. */
export async function listPhotos(): Promise<ProgressPhoto[]> {
  return db.photos.orderBy('date').toArray()
}

export async function getPhoto(id: string): Promise<ProgressPhoto | undefined> {
  return db.photos.get(id)
}

export async function getPhotoFile(id: string): Promise<PhotoFile | undefined> {
  return db.photoFiles.get(id)
}

/** Place des images en grand, pour la page Sauvegarde. */
export async function photosBytes(): Promise<number> {
  let total = 0
  await db.photos.each((p) => {
    total += p.bytes
  })
  return total
}
