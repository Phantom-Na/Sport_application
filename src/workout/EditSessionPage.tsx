import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type MouseEvent } from 'react'
import { PageHeader } from '../app/nav'
import { ROUTES, navigate } from '../app/router'
import { db } from '../db/db'
import type { LogMode, ProgramSession } from '../db/types'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import { setFlash } from './flash'
import { MODE_NAMES } from './modeNames'
import { deleteSession, moveExercise, removeExercise, renameSession, setMode, setRest, setRestBetween, setSets } from './programRepo'
import { MoveList } from './MoveList'
import { DEFAULT_REST, DEFAULT_REST_BETWEEN } from './rest'
import { RestStepper } from './RestStepper'


/** Modifier une séance (maquette 6) : nom, exercices, séries et mode de saisie. */
export function EditSessionPage({ id }: { id: string }) {
  const session = useLiveQuery(async () => (await db.programSessions.get(id)) ?? null, [id])

  async function back(e: MouseEvent) {
    // Une séance-modèle a au moins un exercice : partir d'une séance vide la supprime.
    if (!session || session.exercises.length > 0) return
    e.preventDefault()
    await deleteSession(session.id)
    setFlash(`« ${session.name} » supprimée : elle n’avait aucun exercice.`)
    navigate(ROUTES.myProgrammeEdit)
  }

  return (
    <main className="page" aria-busy={session === undefined ? true : undefined}>
      <a className="back" href={`#${ROUTES.myProgrammeEdit}`} onClick={back}>
        ‹ Retour
      </a>
      <PageHeader title="Modifier la séance" from={`${ROUTES.myProgrammeEdit}?seance=${id}`} />
      {session === null && <p className="card">Cette séance n'existe plus.</p>}
      {session && <SessionEditor key={session.id} session={session} />}
    </main>
  )
}

function SessionEditor({ session }: { session: ProgramSession }) {
  const [name, setName] = useState(session.name)
  const id = session.id
  const last = session.exercises.length - 1
  // Un double toucher sur ↑ ↓ ✕ n'agit qu'une fois, et seulement sur l'exercice visé.
  const [busy, run] = useInFlight(TAP_GUARD_MS)
  return (
    <>
      <label htmlFor="session-name" className="label">Nom de la séance</label>
      <input
        id="session-name"
        className="session-name"
        value={name}
        onChange={(e) => {
          setName(e.target.value)
          renameSession(id, e.target.value)
        }}
        onBlur={() => {
          if (!name.trim()) setName(session.name)
        }}
      />
      <MoveList session={session} block="warmUp" />
      <h2 className="label edit-heading">Exercices</h2>
      {session.exercises.length === 0 ? (
        <p className="card muted">Aucun exercice pour l'instant : ajoutes-en au moins un.</p>
      ) : (
        // Après ↑ ↓ ✕, la liste ignore les touchers un instant : la ligne suivante a pris la place de celle touchée.
        <ul className="card edit-list" inert={busy}>
          {session.exercises.map((e, i) => (
            <li key={`${i}-${e.exerciseId}`} className="edit-ex">
              <span className="edit-ex-top">
                <span className="edit-ex-name">{e.name}</span>
                <span className="row-actions">
                  <button type="button" className="square" aria-label={`Monter ${e.name}`} disabled={i === 0} onClick={() => run(() => moveExercise(id, i, -1, e.exerciseId))}>↑</button>
                  <button type="button" className="square" aria-label={`Descendre ${e.name}`} disabled={i === last} onClick={() => run(() => moveExercise(id, i, 1, e.exerciseId))}>↓</button>
                  <button type="button" className="square danger" aria-label={`Retirer ${e.name}`} onClick={() => run(() => removeExercise(id, i, e.exerciseId))}>✕</button>
                </span>
              </span>
              <span className="edit-ex-controls">
                <select aria-label={`Saisie : ${e.name}`} value={e.mode} onChange={(ev) => setMode(id, i, ev.target.value as LogMode)}>
                  {(Object.keys(MODE_NAMES) as LogMode[]).map((m) => (
                    <option key={m} value={m}>{MODE_NAMES[m]}</option>
                  ))}
                </select>
                <span className="sets-stepper">
                  <button type="button" aria-label={`Moins de séries : ${e.name}`} disabled={e.sets <= 1} onClick={() => setSets(id, i, e.sets - 1)}>−</button>
                  <span className="sets-count">
                    <strong>{e.sets}</strong>
                    <small>{e.sets > 1 ? 'séries' : 'série'}</small>
                  </span>
                  <button type="button" aria-label={`Plus de séries : ${e.name}`} disabled={e.sets >= 10} onClick={() => setSets(id, i, e.sets + 1)}>+</button>
                </span>
              </span>
              <span className="edit-ex-rest">
                <span className="rest-text">
                  <span>Repos</span>
                  <span className="muted small">entre les séries</span>
                </span>
                <RestStepper
                  value={e.rest ?? DEFAULT_REST}
                  less={`Moins de repos : ${e.name}`}
                  more={`Plus de repos : ${e.name}`}
                  onChange={(seconds) => setRest(id, i, seconds)}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      {session.exercises.length > 0 && (
        <>
          <h2 className="label edit-heading">Repos entre exercices</h2>
          <div className="card rest-between">
            <span className="rest-text">
              <span>Avant l'exercice suivant</span>
              <span className="muted small">Après la dernière série d'un exercice</span>
            </span>
            <RestStepper
              value={session.restBetween ?? DEFAULT_REST_BETWEEN}
              less="Moins de repos entre exercices"
              more="Plus de repos entre exercices"
              onChange={(seconds) => setRestBetween(id, seconds)}
            />
          </div>
        </>
      )}
      <a className="button-link ghost" href={`#${ROUTES.pickExercise}?seance=${id}`}>+ Ajouter un exercice</a>
      <p className="muted small center">Il se choisit dans la bibliothèque «&nbsp;Exercices&nbsp;».</p>
      <MoveList session={session} block="stretches" />
    </>
  )
}
