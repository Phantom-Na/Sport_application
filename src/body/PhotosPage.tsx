import { useRef, useState, type ChangeEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink } from '../app/nav'
import { ROUTES } from '../app/router'
import type { PhotoPose } from '../db/types'
import { toLocalDateKey } from '../lib/dates'
import { listPhotos, putPhoto } from './bodyRepo'
import { ComparePhotos } from './ComparePhotos'
import { fmtDay, photoDays, POSES } from './photos'
import { readPhoto } from './shrink'

/** Base pleine : IndexedDB (ou Dexie, qui l'enveloppe) refuse l'écriture avec cette erreur. */
function isQuota(e: unknown): boolean {
  const err = e as { name?: string; inner?: { name?: string } } | null
  return err?.name === 'QuotaExceededError' || err?.inner?.name === 'QuotaExceededError'
}

/** Photos de progression : ajout par pose à une date, puis une carte par date avec ses vignettes. */
export function PhotosPage() {
  const photos = useLiveQuery(listPhotos)
  const [date, setDate] = useState(() => toLocalDateKey(new Date()))
  const [adding, setAdding] = useState<PhotoPose>()
  const [error, setError] = useState<string>()
  // Un seul ajout à la fois, même si un second choix arrive avant que les champs soient désactivés à l'écran.
  const busy = useRef(false)

  const onPick = async (pose: PhotoPose, of: string, e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget
    const file = input.files?.[0]
    // Vidé tout de suite : choisir à nouveau le même fichier relance l'ajout.
    input.value = ''
    if (!file || !date || busy.current) return
    busy.current = true
    setError(undefined)
    try {
      const taken = photos?.some((p) => p.date === date && p.pose === pose)
      if (taken && !window.confirm(`Remplacer la photo ${of} du ${fmtDay(date)} ?`)) return
      setAdding(pose)
      let image: { data: string; thumb: string }
      try {
        image = await readPhoto(file)
      } catch {
        setError("Cette image n'a pas pu être lue.")
        return
      }
      try {
        await putPhoto(date, pose, image)
      } catch (err) {
        setError(isQuota(err) ? 'Plus assez de place sur le téléphone pour cette photo.' : "Cette photo n'a pas pu être enregistrée.")
      }
    } finally {
      busy.current = false
      setAdding(undefined)
    }
  }

  return (
    <main className="page">
      <BackLink to={ROUTES.profile} />
      <h1>Photos</h1>
      <p className="muted">Tes photos restent sur ce téléphone et dans tes sauvegardes.</p>
      <div className="card">
        <label htmlFor="photo-date">Date des photos</label>
        <input id="photo-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <div className="photo-add">
          {POSES.map(({ key, label, of }) => (
            <div key={key}>
              <input
                id={`photo-add-${key}`}
                className="sr-only"
                type="file"
                accept="image/*"
                disabled={!!adding || !date}
                onChange={(e) => void onPick(key, of, e)}
              />
              <label htmlFor={`photo-add-${key}`} className="file-button">
                {adding === key ? 'Ajout…' : `+ ${label}`}
              </label>
            </div>
          ))}
        </div>
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
      </div>
      {photos && <ComparePhotos photos={photos} />}
      {photoDays(photos ?? []).map((day) => (
        <section key={day.date} className="card photo-day" aria-labelledby={`photo-day-${day.date}`}>
          <h2 id={`photo-day-${day.date}`}>{fmtDay(day.date)}</h2>
          <ul className="photo-grid">
            {POSES.map(({ key, label, of }, column) => {
              const photo = day.byPose[key]
              if (!photo) return null
              // Chaque pose garde sa colonne d'une date à l'autre (Face, Profil, Dos).
              return (
                <li key={key} style={{ gridColumn: column + 1 }}>
                  <a href={`#${ROUTES.photo}?id=${encodeURIComponent(photo.id)}`}>
                    <img src={photo.thumb} alt={`Photo ${of} du ${fmtDay(day.date)}`} />
                  </a>
                  <span aria-hidden="true">{label}</span>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </main>
  )
}
