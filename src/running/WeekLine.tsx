/** Une semaine d'un sport : ce qui est fait (« 13,2 km »), l'objectif et son unité, et la part atteinte en pour cent. */
export interface Week {
  done: string
  goal: number
  unit: string
  percent: number
}

/** « 13,2 km sur 15 cette semaine » et sa barre. */
export function WeekLine({ week: { done, goal, percent }, when }: { week: Week; when: string }) {
  return (
    <>
      <p className="run-week">
        <strong>{done}</strong>
        {` sur ${goal} ${when}`}
      </p>
      <div className="bar" aria-hidden="true">
        <div className="bar-fill" style={{ width: `${Math.min(100, Math.floor(percent))}%` }} />
      </div>
    </>
  )
}
