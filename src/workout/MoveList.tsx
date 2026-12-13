import { ROUTES } from '../app/router'
import type { MoveBlock, ProgramSession } from '../db/types'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import { formatSeconds } from './format'
import { BLOCK_PARAMS, MOVE_MAX, MOVE_MIN, stepDuration } from './moves'
import { removeMove, setMoveSeconds, shiftMove } from './programRepo'

const TEXTS: Record<MoveBlock, { title: string; note: string; add: string; in: string; from: string }> = {
  warmUp: {
    title: 'Échauffement',
    note: 'Avant la première série, au minuteur. Ne compte ni dans les séries ni dans l’XP.',
    add: '+ Ajouter à l’échauffement',
    in: 'dans l’échauffement',
    from: 'de l’échauffement',
  },
  stretches: {
    title: 'Étirements',
    note: 'Après la dernière série, au minuteur.',
    add: '+ Ajouter un étirement',
    in: 'dans les étirements',
    from: 'des étirements',
  },
}

/** Une partie de « Modifier la séance » faite au minuteur : ses mouvements, leur durée, et le bouton pour en ajouter. */
export function MoveList({ session, block }: { session: ProgramSession; block: MoveBlock }) {
  const t = TEXTS[block]
  const moves = session[block] ?? []
  const last = moves.length - 1
  const id = session.id
  // Comme pour les exercices : après ↑ ↓ ✕, la liste ignore les touchers un instant.
  const [busy, run] = useInFlight(TAP_GUARD_MS)
  return (
    <>
      <h2 className="label edit-heading">{t.title}</h2>
      <p className="muted small move-note">{t.note}</p>
      {moves.length > 0 && (
        <ul className="card edit-list" inert={busy} aria-label={t.title}>
          {moves.map((m, i) => (
            <li key={`${i}-${m.exerciseId}`} className="edit-ex">
              <span className="edit-ex-top">
                <span className="edit-ex-name">{m.name}</span>
                <span className="row-actions">
                  <button type="button" className="square" aria-label={`Monter ${m.name} ${t.in}`} disabled={i === 0} onClick={() => run(() => shiftMove(id, block, i, -1, m.exerciseId))}>↑</button>
                  <button type="button" className="square" aria-label={`Descendre ${m.name} ${t.in}`} disabled={i === last} onClick={() => run(() => shiftMove(id, block, i, 1, m.exerciseId))}>↓</button>
                  <button type="button" className="square danger" aria-label={`Retirer ${m.name} ${t.from}`} onClick={() => run(() => removeMove(id, block, i, m.exerciseId))}>✕</button>
                </span>
              </span>
              <span className="edit-ex-rest">
                <span className="rest-text">
                  <span>Durée</span>
                </span>
                <span className="sets-stepper">
                  <button type="button" aria-label={`Moins de temps : ${m.name}`} disabled={m.seconds <= MOVE_MIN} onClick={() => setMoveSeconds(id, block, i, stepDuration(m.seconds, -1))}>−</button>
                  <span className="sets-count rest-count">
                    <strong>{formatSeconds(m.seconds)}</strong>
                  </span>
                  <button type="button" aria-label={`Plus de temps : ${m.name}`} disabled={m.seconds >= MOVE_MAX} onClick={() => setMoveSeconds(id, block, i, stepDuration(m.seconds, 1))}>+</button>
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <a className="button-link ghost" href={`#${ROUTES.pickExercise}?seance=${id}&bloc=${BLOCK_PARAMS[block]}`}>{t.add}</a>
    </>
  )
}
