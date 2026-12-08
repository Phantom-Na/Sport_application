// Silhouette des muscles : Open-Muscle-Map, © 2026 PerspicaciousGuy, licence MIT (voir LICENSE-open-muscle-map).
import { useEffect, useRef } from 'react'
import raw from './male-muscle-map.svg?raw'
import { MAP_ZONES, MUSCLE_NAMES, type MapZone, type RepdbMuscle } from './exercises'

// Retire la feuille de style de la silhouette (elle s'appliquerait à toute la page) et ses infobulles en anglais.
const svg = raw
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, '')
  .replace(/<title\b[^>]*>[\s\S]*?<\/title>/g, '')
  .replace('<svg ', '<svg aria-hidden="true" ')
const names = (ids: RepdbMuscle[]) => ids.map((m) => MUSCLE_NAMES[m]).join(', ')
/** « Principal » ou « Principaux », « Secondaire » ou « Secondaires », selon le nombre de muscles. */
const legend = (one: string, many: string, ids: RepdbMuscle[]) => `${ids.length > 1 ? many : one} : ${names(ids)}`
const zones = (ids: RepdbMuscle[]) => new Set<MapZone>(ids.flatMap((m) => MAP_ZONES[m]))

/** Silhouette de face et de dos : muscles principaux en couleur vive, secondaires en couleur douce. */
export function MuscleMap({ primary, secondary }: { primary: RepdbMuscle[]; secondary: RepdbMuscle[] }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const main = zones(primary)
    const other = zones(secondary)
    ref.current?.querySelectorAll<SVGGElement>('[data-muscle-id]').forEach((g) => {
      const id = g.dataset.muscleId as MapZone
      const role = main.has(id) ? 'primary' : other.has(id) ? 'secondary' : null
      if (role) g.dataset.role = role
      else delete g.dataset.role
    })
  }, [primary, secondary])
  const label = `Muscles ciblés : ${names(primary)}` + (secondary.length ? ` ; secondaires : ${names(secondary)}` : '')
  return (
    <figure className="muscle-figure">
      <div ref={ref} className="muscle-map" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption className="muscle-legend">
        <span><i className="swatch primary" /> {legend('Principal', 'Principaux', primary)}</span>
        {secondary.length > 0 && <span><i className="swatch secondary" /> {legend('Secondaire', 'Secondaires', secondary)}</span>}
      </figcaption>
    </figure>
  )
}
