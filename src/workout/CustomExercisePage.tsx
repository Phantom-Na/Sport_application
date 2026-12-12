import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES, navigate } from '../app/router'
import { db } from '../db/db'
import type { CustomExercise, LogMode } from '../db/types'
import { useInFlight } from '../lib/useInFlight'
import { GROUPS } from '../programme/groups'
import { NAME_MAX, NOTES_MAX, deleteConfirmText, deleteCustomExercise, foldName, saveCustomExercise } from './customExercisesRepo'
import { MODE_NAMES } from './modeNames'
import { addExercise } from './programRepo'

/** `retour` n'accepte que l'accueil de l'onglet Exercices ou la liste d'un de ses groupes. */
function safeLibraryBack(raw: string | null): string {
  return raw && /^\/programme\/exercices(\?groupe=[a-z-]+)?$/.test(raw) ? raw : ROUTES.exercises
}

/**
 * Créer, modifier ou supprimer un exercice perso. `?id=` modifie ; `?seance=` (venu de « Choisir un exercice ») ajoute
 * l'exercice créé à cette séance ; `?nom=` préremplit le nom ; `?retour=` choisit la page de la bibliothèque où revenir.
 */
export function CustomExercisePage({ params }: { params: URLSearchParams }) {
  const id = params.get('id')
  const sessionId = params.get('seance')
  const existing = useLiveQuery(async () => (id ? ((await db.customExercises.get(id)) ?? null) : undefined), [id])
  const back = sessionId ? `${ROUTES.pickExercise}?seance=${sessionId}` : safeLibraryBack(params.get('retour'))
  const done = sessionId ? `${ROUTES.myProgrammeEdit}?seance=${sessionId}` : back
  const query = params.toString()
  return (
    <main className="page" aria-busy={id && existing === undefined ? true : undefined}>
      <BackLink to={back} />
      <PageHeader title={id ? 'Modifier l’exercice' : 'Nouvel exercice'} from={ROUTES.customExercise + (query ? `?${query}` : '')} />
      {existing === null && <p className="card">Cet exercice n’existe plus.</p>}
      {(!id || existing) && (
        <ExerciseForm key={existing?.id ?? 'new'} initial={existing ?? undefined} initialName={params.get('nom') ?? ''} sessionId={sessionId} back={back} done={done} />
      )}
    </main>
  )
}

function ExerciseForm({ initial, initialName, sessionId, back, done }: {
  initial?: CustomExercise
  initialName: string
  sessionId: string | null
  back: string
  done: string
}) {
  const [name, setName] = useState(initial?.name ?? initialName.slice(0, NAME_MAX))
  const [group, setGroup] = useState(initial?.group ?? '')
  const [mode, setMode] = useState<LogMode>(initial?.mode ?? 'poids')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  // L'exercice qu'on vient d'enregistrer n'est pas un doublon de lui-même : la liste vivante le voit arriver
  // pendant qu'on l'ajoute à la séance, avant de quitter la page.
  const [savedId, setSavedId] = useState<string>()
  const others = useLiveQuery(() => db.customExercises.toArray(), [])
  const clash = others?.find((e) => e.id !== initial?.id && e.id !== savedId && foldName(e.name) === foldName(name))
  const [busy, run] = useInFlight()

  const save = () =>
    run(async () => {
      const exerciseId = await saveCustomExercise({ id: initial?.id, name, group, mode, notes })
      setSavedId(exerciseId)
      if (sessionId) await addExercise(sessionId, { exerciseId, name: name.trim().slice(0, NAME_MAX), mode })
      navigate(done)
    })

  const remove = async () => {
    if (!initial) return
    const sessions = await db.programSessions.toArray()
    if (!window.confirm(deleteConfirmText(initial.name, sessions, initial.id))) return
    await run(async () => {
      await deleteCustomExercise(initial.id)
      navigate(back)
    })
  }

  return (
    <>
      <label htmlFor="cx-name">Nom</label>
      <input id="cx-name" autoFocus={!initial} maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} placeholder="Presse à cuisses" />
      {clash && <p className="field-error" role="alert">{`Tu as déjà un exercice « ${clash.name} ».`}</p>}
      <label htmlFor="cx-group">Groupe musculaire</label>
      <select id="cx-group" value={group} onChange={(e) => setGroup(e.target.value)}>
        <option value="">Aucun groupe</option>
        {GROUPS.map((g) => (
          <option key={g.id} value={g.id}>{g.name}</option>
        ))}
      </select>
      <label htmlFor="cx-mode">Saisie</label>
      <select id="cx-mode" value={mode} onChange={(e) => setMode(e.target.value as LogMode)}>
        {(Object.keys(MODE_NAMES) as LogMode[]).map((m) => (
          <option key={m} value={m}>{MODE_NAMES[m]}</option>
        ))}
      </select>
      <label htmlFor="cx-notes">Notes (facultatif)</label>
      <textarea id="cx-notes" className="notes-field" rows={3} maxLength={NOTES_MAX} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Réglages, consignes…" />
      <div className="row form-actions">
        <button onClick={() => navigate(back)}>Annuler</button>
        <button className="primary" disabled={!name.trim() || !!clash || busy} onClick={save}>
          Enregistrer
        </button>
      </div>
      {initial && (
        <button className="danger delete-wide" disabled={busy} onClick={remove}>
          Supprimer cet exercice
        </button>
      )}
    </>
  )
}
