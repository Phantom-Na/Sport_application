import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { PhotoPose, ProgressPhoto, WeighIn } from '../db/types'
import { listWeighIns } from '../weight/weightRepo'
import { getPhotoFile } from './bodyRepo'
import { compareDefaults, fmtDay, nearestWeighIn, photoDays, POSES, weightGapText } from './photos'

const fmtKg = (kg: number) => `${kg.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg`

/** L'image en grand, lue seulement ici et sur la page d'une photo. */
function FullImage({ id, alt }: { id: string; alt: string }) {
  const file = useLiveQuery(() => getPhotoFile(id), [id])
  return file ? <img src={file.data} alt={alt} /> : <div className="compare-empty" aria-busy="true" />
}

/** « Comparer » : deux dates côte à côte, la même pose, le poids de chaque jour et l'écart. */
export function ComparePhotos({ photos }: { photos: ProgressPhoto[] }) {
  const weighIns = useLiveQuery(listWeighIns)
  const [picked, setPicked] = useState<{ before?: string; after?: string; pose?: PhotoPose }>({})
  const defaults = compareDefaults(photos)
  if (!defaults) return null

  const days = photoDays(photos)
  // Une date choisie puis supprimée revient à la date proposée.
  const known = (date?: string) => (date && days.some((d) => d.date === date) ? date : undefined)
  const before = known(picked.before) ?? defaults.before
  const after = known(picked.after) ?? defaults.after
  const pose = POSES.find((p) => p.key === (picked.pose ?? defaults.pose)) ?? POSES[0]
  const weightOf = (date: string): WeighIn | undefined => (weighIns ? nearestWeighIn(date, weighIns) : undefined)
  const sides = [before, after].map((date) => ({ date, photo: days.find((d) => d.date === date)?.byPose[pose.key], weight: weightOf(date) }))
  const [a, b] = sides
  // Deux poids distincts seulement : une même pesée proche des deux dates ne fait pas un écart.
  const gap = a.weight && b.weight && a.weight.id !== b.weight.id ? weightGapText(a.weight, b.weight) : undefined

  const dateSelect = (id: string, label: string, value: string, key: 'before' | 'after') => (
    <div>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => setPicked((p) => ({ ...p, [key]: e.target.value }))}>
        {days.map((d) => (
          <option key={d.date} value={d.date}>
            {fmtDay(d.date)}
          </option>
        ))}
      </select>
    </div>
  )

  return (
    <section className="card compare" aria-labelledby="compare-title">
      <h2 id="compare-title">Comparer</h2>
      <div className="compare-dates">
        {dateSelect('compare-before', 'Avant', before, 'before')}
        {dateSelect('compare-after', 'Après', after, 'after')}
      </div>
      <div className="chips compare-poses" role="group" aria-label="Pose">
        {POSES.map((p) => (
          <button
            key={p.key}
            type="button"
            className={p.key === pose.key ? 'chip active' : 'chip'}
            aria-pressed={p.key === pose.key}
            onClick={() => setPicked((c) => ({ ...c, pose: p.key }))}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="compare-grid">
        {sides.map(({ date, photo, weight }, i) => (
          <figure key={i} aria-labelledby={`compare-caption-${i}`}>
            {photo ? (
              // Une clé par photo : en changeant de pose ou de date, l'ancienne image ne reste pas sous le nouveau titre.
              <FullImage key={photo.id} id={photo.id} alt={`Photo ${pose.of} du ${fmtDay(date)}`} />
            ) : (
              <div className="compare-empty">Pas de photo {pose.of} ce jour-là.</div>
            )}
            {/* La date et le poids passent à la ligne d'un seul tenant, jamais « kg » seul. */}
            <figcaption id={`compare-caption-${i}`}>
              <span>{fmtDay(date)}</span>
              {weight && (
                <>
                  {' '}
                  <span>· {fmtKg(weight.kg)}</span>
                </>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
      {gap && <p className="compare-gap">{gap}</p>}
    </section>
  )
}
