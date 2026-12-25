import { formatKm } from './format'

/** « 13,2 km sur 15 cette semaine » et sa barre. */
export function WeekLine({ meters, goalKm, when }: { meters: number; goalKm: number; when: string }) {
  return (
    <>
      <p className="run-week">
        <strong>{formatKm(meters)}</strong>
        {` sur ${goalKm} ${when}`}
      </p>
      <div className="bar" aria-hidden="true">
        <div className="bar-fill" style={{ width: `${Math.min(100, Math.floor(meters / (goalKm * 10)))}%` }} />
      </div>
    </>
  )
}
