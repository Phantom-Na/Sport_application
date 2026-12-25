import { NBSP } from '../lib/text'
import { WeekLine, type Week } from './WeekLine'

interface WeekCardProps {
  week: Week
  /** Ce qui manque, ou ce qui est gagné (`won`). */
  text: string
  won: boolean
  step: (goal: number, dir: -1 | 1) => number
  onGoal: (goal: number) => void
}

/** « Ta semaine » : ce qui est fait, ce qui manque et le réglage de l'objectif. */
export function WeekCard({ week, text, won, step, onGoal }: WeekCardProps) {
  const { goal, unit } = week
  const button = (dir: -1 | 1) => ({ disabled: step(goal, dir) === goal, onClick: () => onGoal(step(goal, dir)) })
  return (
    <section className="card" aria-label="Ta semaine">
      <WeekLine week={week} when="cette semaine" />
      <p className={`small ${won ? 'gold-text' : 'muted'}`}>{text}</p>
      <div className="goal-row">
        <span className="small">{`Objectif : ${goal}${NBSP}${unit} par semaine`}</span>
        <span className="mini-stepper">
          <button type="button" aria-label="Baisser l’objectif" {...button(-1)}>−</button>
          <button type="button" aria-label="Augmenter l’objectif" {...button(1)}>+</button>
        </span>
      </div>
    </section>
  )
}
