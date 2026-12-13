import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink } from '../app/nav'
import { navigate, ROUTES } from '../app/router'
import { deletePhoto, getPhoto, getPhotoFile } from './bodyRepo'
import { fmtDay, POSES } from './photos'

/** Une photo en grand : pose et date en titre, suppression avec confirmation. */
export function PhotoPage({ id }: { id: string | null }) {
  // `undefined` : en cours de lecture ; `null` : pas de photo à cet id.
  const photo = useLiveQuery(async () => (id ? ((await getPhoto(id)) ?? null) : null), [id])
  const file = useLiveQuery(async () => (id ? ((await getPhotoFile(id)) ?? null) : null), [id])
  const [deleting, setDeleting] = useState(false)

  if (photo === undefined || (photo === null && deleting))
    return (
      <main className="page" aria-busy="true">
        <BackLink to={ROUTES.photos} />
      </main>
    )
  if (photo === null)
    return (
      <main className="page">
        <BackLink to={ROUTES.photos} />
        <p className="card">Photo introuvable.</p>
      </main>
    )

  const pose = POSES.find((p) => p.key === photo.pose) ?? POSES[0]
  const day = fmtDay(photo.date)
  const onDelete = async () => {
    if (deleting || !window.confirm(`Supprimer la photo ${pose.of} du ${day} ?`)) return
    setDeleting(true)
    try {
      await deletePhoto(photo.id)
      navigate(ROUTES.photos)
    } catch {
      setDeleting(false)
    }
  }

  return (
    <main className="page">
      <BackLink to={ROUTES.photos} />
      <h1>{pose.label}</h1>
      <p className="muted">{day}</p>
      {file && <img className="photo-full" src={file.data} alt={`Photo ${pose.of} du ${day}`} />}
      <button type="button" className="danger delete-wide" disabled={deleting} onClick={() => void onDelete()}>
        Supprimer cette photo
      </button>
    </main>
  )
}
