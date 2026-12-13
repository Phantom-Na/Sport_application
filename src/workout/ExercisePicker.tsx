import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES, navigate } from '../app/router'
import { db } from '../db/db'
import { CATEGORY_NAMES, EXERCISES, GROUPS, exerciseImages, familiesOf, type Exercise } from '../programme/exercises'
import { RepdbCredit } from '../programme/RepdbCredit'
import { useInFlight } from '../lib/useInFlight'
import type { CustomExercise, MoveBlock } from '../db/types'
import { foldName as fold, listCustomExercises } from './customExercisesRepo'
import { MODE_NAMES } from './modeNames'
import { BLOCK_PARAMS, defaultMoveSeconds } from './moves'
import { CARDIO, suggestedStretches } from './moveSuggestions'
import { addExercise, addMove } from './programRepo'

export const MAX_RESULTS = 30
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

/** Exercices perso dont le nom contient la recherche ; ceux qui commencent par elle d'abord. */
function searchCustom(customs: CustomExercise[], query: string): CustomExercise[] {
  const q = fold(query.trim())
  if (!q) return []
  return customs
    .map((c) => ({ c, key: fold(c.name) }))
    .filter((x) => x.key.includes(q))
    .sort((a, b) => Number(b.key.startsWith(q)) - Number(a.key.startsWith(q)) || a.c.name.localeCompare(b.c.name, 'fr'))
    .map((x) => x.c)
}

function Choice({ name, detail, added, onAdd }: { name: string; detail: string; added: boolean; onAdd: () => void }) {
  return (
    <li>
      <span className="choice-text">
        {name} <span className="muted small">{detail}</span>
      </span>
      {added ? (
        <button type="button" disabled aria-label={`${name} : déjà dans la séance`}>Déjà ajouté</button>
      ) : (
        <button type="button" aria-label={`Ajouter ${name}`} onClick={onAdd}>Ajouter</button>
      )}
    </li>
  )
}

/**
 * Choisir un exercice de la bibliothèque pour une séance (fichier chargé à part : il contient les 708 exercices).
 * Avec `bloc`, un mouvement d'échauffement ou d'étirement : bibliothèque seulement, suggestions en tête.
 */
export default function ExercisePicker({ sessionId, bloc }: { sessionId: string; bloc?: MoveBlock }) {
  const session = useLiveQuery(async () => (await db.programSessions.get(sessionId)) ?? null, [sessionId])
  const [query, setQuery] = useState('')
  const [groupId, setGroupId] = useState<string>()
  const back = `${ROUTES.myProgrammeEdit}?seance=${sessionId}`
  const inSession = new Set((bloc ? (session?.[bloc] ?? []) : (session?.exercises ?? [])).map((x) => x.exerciseId))
  const group = GROUPS.find((g) => g.id === groupId)
  const results = searchExercises(query)
  const customs = useLiveQuery(listCustomExercises, [])
  // Échauffement et étirements : bibliothèque seulement (illustrations ; un exercice perso renommé n'a pas à les suivre).
  const customResults = bloc ? [] : searchCustom(customs ?? [], query)
  const typed = query.trim()
  const createHref = `#${ROUTES.customExercise}?${new URLSearchParams(typed ? { seance: sessionId, nom: typed } : { seance: sessionId })}`

  const [, run] = useInFlight()

  function add(e: Exercise) {
    run(async () => {
      if (bloc) await addMove(sessionId, bloc, { exerciseId: e.id, name: e.name, seconds: defaultMoveSeconds(e.category), images: exerciseImages(e) })
      else await addExercise(sessionId, { exerciseId: e.id, name: e.name, category: e.category })
      navigate(back)
    })
  }
  function addCustom(c: CustomExercise) {
    run(async () => {
      await addExercise(sessionId, { exerciseId: c.id, name: c.name, mode: c.mode })
      navigate(back)
    })
  }
  const libraryChoice = (e: Exercise) => <Choice key={e.id} name={e.name} detail={CATEGORY_NAMES[e.category]} added={inSession.has(e.id)} onAdd={() => add(e)} />
  const customChoice = (c: CustomExercise, detail: string) => <Choice key={c.id} name={c.name} detail={detail} added={inSession.has(c.id)} onAdd={() => addCustom(c)} />
  const groupCustoms = group && !bloc ? (customs ?? []).filter((c) => c.group === group.id) : []
  const suggestions = bloc && session ? suggestedStretches(session.exercises, customs ?? []) : []
  const title = bloc === 'warmUp' ? 'Ajouter à l’échauffement' : bloc === 'stretches' ? 'Ajouter un étirement' : 'Choisir un exercice'

  return (
    <main className="page" aria-busy={session === undefined ? true : undefined}>
      <BackLink to={back} />
      <PageHeader title={title} from={`${ROUTES.pickExercise}?seance=${sessionId}${bloc ? `&bloc=${BLOCK_PARAMS[bloc]}` : ''}`} />
      {session === null && <p className="card">Cette séance n'existe plus.</p>}
      {session && (
        <>
          <p className="muted small">Pour « {session.name} »</p>
          <input type="search" aria-label="Rechercher un exercice" placeholder="Rechercher un exercice" value={query} onChange={(e) => setQuery(e.target.value)} />
          {typed ? (
            <>
              {customResults.length + results.length > 0 ? (
                <>
                  <ul className="card choice-list" aria-label="Résultats">
                    {customResults.map((c) => customChoice(c, 'À toi'))}
                    {results.map(libraryChoice)}
                  </ul>
                  {!bloc && <p className="muted">Pas dans la liste ?</p>}
                </>
              ) : (
                <p className="card muted">Aucun exercice ne correspond.</p>
              )}
              {!bloc && <a className="button-link ghost" href={createHref}>{`Créer « ${typed} »`}</a>}
            </>
          ) : group ? (
            <>
              <button type="button" className="link-button" onClick={() => setGroupId(undefined)}>‹ Tous les groupes</button>
              <h2 className="section-title">{group.name}</h2>
              {groupCustoms.length > 0 && (
                <section className="card">
                  <h3 className="family-title">Mes exercices</h3>
                  <ul className="choice-list" aria-label="Mes exercices">
                    {groupCustoms.map((c) => customChoice(c, 'À toi'))}
                  </ul>
                </section>
              )}
              {familiesOf(group).map((f) => (
                <section key={f.id} className="card">
                  {f.variants.length > 1 && <h3 className="family-title">{f.title}</h3>}
                  <ul className="choice-list">
                    {f.variants.map(libraryChoice)}
                  </ul>
                </section>
              ))}
            </>
          ) : bloc ? (
            <>
              {bloc === 'warmUp' && (
                <>
                  <h2 className="section-title">Cardio</h2>
                  <ul className="card choice-list" aria-label="Cardio">
                    {CARDIO.map(libraryChoice)}
                  </ul>
                </>
              )}
              {suggestions.length > 0 && (
                <>
                  <h2 className="section-title">Pour cette séance</h2>
                  {suggestions.map(({ group: g, stretches }) => (
                    <section key={g.id} className="card">
                      <h3 className="family-title">{g.name}</h3>
                      <ul className="choice-list">{stretches.map(libraryChoice)}</ul>
                    </section>
                  ))}
                </>
              )}
              <h2 className="section-title">Par muscle</h2>
              <div className="group-grid">
                {GROUPS.map((g) => (
                  <button key={g.id} type="button" className="group-tile" onClick={() => setGroupId(g.id)}>
                    <strong>{g.name}</strong>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {customs && customs.length > 0 && (
                <>
                  <h2 className="section-title">Mes exercices</h2>
                  <ul className="card choice-list" aria-label="Mes exercices">
                    {customs.map((c) => customChoice(c, GROUPS.find((g) => g.id === c.group)?.name ?? MODE_NAMES[c.mode]))}
                  </ul>
                </>
              )}
              <a className="button-link ghost" href={createHref}>Créer un exercice</a>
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
