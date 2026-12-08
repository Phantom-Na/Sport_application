import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES, navigate } from '../app/router'
import { db } from '../db/db'
import { CATEGORY_NAMES, EXERCISES, GROUPS, familiesOf, type Exercise } from '../programme/exercises'
import { RepdbCredit } from '../programme/RepdbCredit'
import { useInFlight } from '../lib/useInFlight'
import { addExercise } from './programRepo'

export const MAX_RESULTS = 30
/** Sans accents, sans majuscules, apostrophes unifiées. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/’/g, "'").toLowerCase()
const INDEX = EXERCISES.map((e) => ({ e, key: fold(e.name) }))

/** Exercices dont le nom contient la recherche ; ceux qui commencent par elle d'abord. */
export function searchExercises(query: string): Exercise[] {
  const q = fold(query.trim())
  if (!q) return []
  return INDEX.filter((x) => x.key.includes(q))
    .sort((a, b) => Number(b.key.startsWith(q)) - Number(a.key.startsWith(q)) || a.e.name.localeCompare(b.e.name, 'fr'))
    .slice(0, MAX_RESULTS)
    .map((x) => x.e)
}

function Choice({ e, added, onAdd }: { e: Exercise; added: boolean; onAdd: (e: Exercise) => void }) {
  return (
    <li>
      <span className="choice-text">
        {e.name} <span className="muted small">{CATEGORY_NAMES[e.category]}</span>
      </span>
      {added ? (
        <button type="button" disabled aria-label={`${e.name} : déjà dans la séance`}>Déjà ajouté</button>
      ) : (
        <button type="button" aria-label={`Ajouter ${e.name}`} onClick={() => onAdd(e)}>Ajouter</button>
      )}
    </li>
  )
}

/** Choisir un exercice de la bibliothèque pour une séance (fichier chargé à part : il contient les 708 exercices). */
export default function ExercisePicker({ sessionId }: { sessionId: string }) {
  const session = useLiveQuery(async () => (await db.programSessions.get(sessionId)) ?? null, [sessionId])
  const [query, setQuery] = useState('')
  const [groupId, setGroupId] = useState<string>()
  const back = `${ROUTES.myProgrammeEdit}?seance=${sessionId}`
  const inSession = new Set(session?.exercises.map((x) => x.exerciseId))
  const group = GROUPS.find((g) => g.id === groupId)
  const results = searchExercises(query)

  const [, run] = useInFlight()

  function add(e: Exercise) {
    run(async () => {
      await addExercise(sessionId, { exerciseId: e.id, name: e.name, category: e.category })
      navigate(back)
    })
  }

  return (
    <main className="page" aria-busy={session === undefined ? true : undefined}>
      <BackLink to={back} />
      <PageHeader title="Choisir un exercice" from={`${ROUTES.pickExercise}?seance=${sessionId}`} />
      {session === null && <p className="card">Cette séance n'existe plus.</p>}
      {session && (
        <>
          <p className="muted small">Pour « {session.name} »</p>
          <input type="search" aria-label="Rechercher un exercice" placeholder="Rechercher un exercice" value={query} onChange={(e) => setQuery(e.target.value)} />
          {query.trim() ? (
            results.length > 0 ? (
              <ul className="card choice-list" aria-label="Résultats">
                {results.map((e) => <Choice key={e.id} e={e} added={inSession.has(e.id)} onAdd={add} />)}
              </ul>
            ) : (
              <p className="card muted">Aucun exercice ne correspond.</p>
            )
          ) : group ? (
            <>
              <button type="button" className="link-button" onClick={() => setGroupId(undefined)}>‹ Tous les groupes</button>
              <h2 className="section-title">{group.name}</h2>
              {familiesOf(group).map((f) => (
                <section key={f.id} className="card">
                  {f.variants.length > 1 && <h3 className="family-title">{f.title}</h3>}
                  <ul className="choice-list">
                    {f.variants.map((e) => <Choice key={e.id} e={e} added={inSession.has(e.id)} onAdd={add} />)}
                  </ul>
                </section>
              ))}
            </>
          ) : (
            <>
              <h2 className="section-title">Par muscle</h2>
              <div className="group-grid">
                {GROUPS.map((g) => (
                  <button key={g.id} type="button" className="group-tile" onClick={() => setGroupId(g.id)}>
                    <strong>{g.name}</strong>
                  </button>
                ))}
              </div>
            </>
          )}
          <RepdbCredit />
        </>
      )}
    </main>
  )
}
