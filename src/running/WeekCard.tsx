import { NBSP } from '../lib/text'
import { WeekLine } from './WeekLine'

interface WeekCardProps {
  meters: number
  goalKm: number
  /** Ce qui manque, ou ce qui est gagné (`won`). */
  text: string
  won: boolean
  step: (km: number, dir: -1 | 1) => number
  onGoal: (km: number) => void
}

/** « Ta semaine » : les kilomètres, ce qui manque et le réglage de l'objectif. */
export function WeekCard({ meters, goalKm, text, won, step, onGoal }: WeekCardProps) {
  const button = (dir: -1 | 1) => ({ disabled: step(goalKm, dir) === goalKm, onClick: () => onGoal(step(goalKm, dir)) })
  return (
    <section className="card" aria-label="Ta semaine">
      <WeekLine meters={meters} goalKm={goalKm} when="cette semaine" />
      <p className={`small ${won ? 'gold-text' : 'muted'}`}>{text}</p>
      <div className="goal-row">
        <span className="small">{`Objectif : ${goalKm}${NBSP}km par semaine`}</span>
        <span className="mini-stepper">
          <button type="button" aria-label="Baisser l’objectif" {...button(-1)}>−</button>
          <button type="button" aria-label="Augmenter l’objectif" {...button(1)}>+</button>
        </span>
      </div>
    </section>
  )
}
