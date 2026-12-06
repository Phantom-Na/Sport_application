// Silhouette des muscles : Open-Muscle-Map, © 2026 PerspicaciousGuy, licence MIT (voir LICENSE-open-muscle-map).
import { useEffect, useRef } from 'react'
import raw from './male-muscle-map.svg?raw'
import { MUSCLE_NAMES, type MuscleId } from './exercises'

const svg = raw.replace('<svg ', '<svg aria-hidden="true" ')
const names = (ids: MuscleId[]) => ids.map((m) => MUSCLE_NAMES[m] ?? m).join(', ')

/** Silhouette de face et de dos : muscles principaux en couleur vive, secondaires en couleur douce. */
export function MuscleMap({ primary, secondary }: { primary: MuscleId[]; secondary: MuscleId[] }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelectorAll<SVGGElement>('[data-muscle-id]').forEach((g) => {
      const id = g.dataset.muscleId as MuscleId
      const role = primary.includes(id) ? 'primary' : secondary.includes(id) ? 'secondary' : null
      if (role) g.dataset.role = role
      else delete g.dataset.role
    })
  }, [primary, secondary])
  const label = `Muscles ciblés : ${names(primary)}` + (secondary.length ? ` ; secondaires : ${names(secondary)}` : '')
  return (
    <figure className="muscle-figure">
      <div ref={ref} className="muscle-map" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption className="muscle-legend">
        <span><i className="swatch primary" /> {names(primary)}</span>
        {secondary.length > 0 && <span><i className="swatch secondary" /> {names(secondary)}</span>}
      </figcaption>
    </figure>
  )
}
