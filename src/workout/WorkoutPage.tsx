import { useState } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES, navigate } from '../app/router'
import type { CustomExercise, MoveBlock, Workout, WorkoutExercise, WorkoutSet } from '../db/types'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import { formatSet, formatSets, plural } from './format'
import { MoveCard } from './MoveCard'
import { pendingIndex } from './moves'
import { lastTimeSets, lastTimeWarmUps, prefill, warmUpPrefill } from './prefill'
import { bestSet, finishedInOrder, owedSets, recordFlags } from './progress'
import { restFor } from './rest'
import { RestBanner } from './RestBanner'
import { primeSound, usePrimeOnTouch } from './restSignals'
import { SetInput, fromRaw, toRaw, type RawSet } from './SetInput'
import { useProgramData } from './useProgramData'
import { isCustomExercise } from './customExercisesRepo'
import {
  abandonWorkout, editSet, editWarmUp, finishWorkout, markMove, moveToEnd, removeWarmUp, setUnavailable, skipMoves, validateSet, validateWarmUp,
} from './workoutRepo'
import { NBSP, spoken } from '../lib/text'

/** Toutes les séries déjà faites de cet exercice dans ce mode (séances finies). */
function pastSets(ex: WorkoutExercise, workouts: Workout[]): WorkoutSet[] {
  return finishedInOrder(workouts).flatMap((w) => w.exercises.filter((e) => e.exerciseId === ex.exerciseId && e.mode === ex.mode).flatMap((e) => e.sets))
}

/** Séance en cours (maquette 2). */
export function WorkoutPage() {
  const data = useProgramData()
  const running = data?.workouts.find((w) => w.status === 'en-cours')
  if (!data) return <main className="page" aria-busy="true" />
  if (!running)
    return (
      <main className="page">
        <BackLink to={ROUTES.myProgramme} />
        <PageHeader title="Séance" from={ROUTES.workout} />
        <p className="card">Aucune séance en cours.</p>
        <a className="button-link primary" href={`#${ROUTES.myProgramme}`}>Mon programme</a>
      </main>
    )
  return <RunningWorkout key={running.id} workout={running} history={data.workouts} customs={data.customExercises} />
}

function RunningWorkout({ workout, history, customs }: { workout: Workout; history: Workout[]; customs: CustomExercise[] }) {
  // Séries en plus demandées par exercice, et exercice rouvert : propres à l'écran, rien n'est écrit tant qu'on ne valide pas.
  const [bonus, setBonus] = useState<Record<string, number>>({})
  const [focus, setFocus] = useState<string>()
  const [editing, setEditing] = useState<number>()
  // Échauffement en cours de saisie (pour cet exercice) ou échauffement fait en correction.
  const [warmFor, setWarmFor] = useState<string>()
  const [editingWarm, setEditingWarm] = useState<{ exerciseId: string; index: number }>()
  const [draft, setDraft] = useState<{ key: string; raw: RawSet }>()
  const [cheer, setCheer] = useState<string>()
  // Un double toucher sur Valider ou Plus tard n'agit qu'une fois, et pas sur la série ou l'exercice qui prend la place.
  const [busy, run] = useInFlight(TAP_GUARD_MS)
  // Terminer n'a pas de délai de garde (il quitte l'écran) : il ne doit pas être bloqué juste après la dernière série.
  const [, runOnce] = useInFlight()
  usePrimeOnTouch()

  const slots = (e: WorkoutExercise) => e.plannedSets + (bonus[e.exerciseId] ?? 0)
  // Un exercice à la machine indisponible n'attend plus de série, tant qu'on ne le reprend pas.
  const open = (e: WorkoutExercise) => !e.unavailable && e.sets.length < slots(e)
  const focused = focus ? workout.exercises.findIndex((e) => e.exerciseId === focus && open(e)) : -1
  const current = focused >= 0 ? focused : workout.exercises.findIndex(open)
  const ex = current >= 0 ? workout.exercises[current] : undefined
  const custom = ex && isCustomExercise(ex.exerciseId)
  const notes = custom ? customs.find((c) => c.id === ex.exerciseId)?.notes : undefined
  const planned = workout.exercises.reduce((n, e) => n + owedSets(e), 0)
  const done = workout.exercises.reduce((n, e) => n + Math.min(e.sets.length, e.plannedSets), 0)
  const allDone = workout.exercises.every((e) => e.sets.length >= owedSets(e))
  // Mouvement au minuteur : l'échauffement passe avant la carte d'exercice ; les étirements, une fois aucune série à faire.
  const warmAt = ex ? pendingIndex(workout.warmUp) : -1
  const stretchAt = ex ? -1 : pendingIndex(workout.stretches)
  const block: MoveBlock | undefined = warmAt >= 0 ? 'warmUp' : stretchAt >= 0 ? 'stretches' : undefined
  const moves = block ? workout[block]! : []
  const moveAt = block === 'warmUp' ? warmAt : stretchAt
  const move = block ? moves[moveAt] : undefined

  const lastTime = ex && lastTimeSets(ex.exerciseId, ex.mode, history)
  const past = ex ? pastSets(ex, history) : []
  const best = ex && bestSet(ex.mode, past)
  const flags = ex ? recordFlags(ex.mode, past, ex.sets) : []
  const setIndex = ex ? (editing ?? ex.sets.length) : 0
  const warmUps = ex?.warmUpSets ?? []
  // Les échauffements se notent avant la première série de travail, sauf pour un exercice en durée.
  const canWarm = !!ex && ex.mode !== 'duree' && ex.sets.length === 0 && editing === undefined
  const warmEdit = ex && editingWarm?.exerciseId === ex.exerciseId && editingWarm.index < warmUps.length ? editingWarm.index : undefined
  const warmEntry = canWarm && warmEdit === undefined && warmFor === ex?.exerciseId
  const warmMode = warmEntry || warmEdit !== undefined
  const warmIndex = warmEdit ?? warmUps.length
  const warmSuggestion = ex && warmEntry ? warmUpPrefill(ex, lastTimeWarmUps(ex.exerciseId, ex.mode, history), lastTime) : undefined
  // Séries en plus encore à faire (touchées par erreur, elles se retirent tout de suite).
  const extra = ex ? slots(ex) - Math.max(ex.plannedSets, ex.sets.length) : 0
  // La saisie en cours appartient à un exercice précis : elle ne suit pas une autre carte qui prendrait sa place.
  const slotKey = `${ex?.exerciseId}:${current}:${setIndex}:${editing !== undefined}:${warmMode ? `w${warmIndex}${warmEdit !== undefined}` : ''}`
  const suggested =
    ex &&
    (warmEdit !== undefined ? warmUps[warmEdit] : warmSuggestion ? warmSuggestion.values : editing !== undefined ? ex.sets[editing] : prefill(ex, setIndex, lastTime))
  const raw = draft?.key === slotKey ? draft.raw : suggested ? toRaw(suggested) : {}
  const values = ex && fromRaw(ex.mode, raw)
  // Repos en cours, déduit de l'heure de la dernière série validée et de l'exercice affiché.
  const rest = restFor(workout, current)
  const hint =
    editing !== undefined || warmEdit !== undefined
      ? 'correction'
      : warmSuggestion
        ? warmSuggestion.hint
        : setIndex > 0
          ? `pré-rempli comme la série ${setIndex}`
          : lastTime
            ? 'comme la dernière fois'
            : 'valeurs de départ'

  const save = () =>
    run(async () => {
      if (!ex || !values) return
      // Un échauffement ne compte nulle part : ni série, ni record.
      if (warmMode) {
        if (warmEdit !== undefined) await editWarmUp(workout.id, current, warmEdit, warmUps[warmEdit].at, values)
        else await validateWarmUp(workout.id, current, ex.exerciseId, values, new Date())
        setCheer(undefined)
        setWarmFor(undefined)
        setEditingWarm(undefined)
        setDraft(undefined)
        return
      }
      const isRecord = editing === undefined && recordFlags(ex.mode, past, [...ex.sets, { ...values, at: '' }]).at(-1)
      if (editing !== undefined) await editSet(workout.id, current, editing, values)
      else await validateSet(workout.id, current, values, new Date())
      // Annonce qui reste visible même quand la carte passe à l'exercice suivant.
      setCheer(isRecord ? `Record battu${NBSP}: ${ex.name} ${formatSet(ex.mode, values)}` : undefined)
      setEditing(undefined)
      setDraft(undefined)
    })

  const removeWarm = () =>
    run(async () => {
      if (warmEdit === undefined) return
      await removeWarmUp(workout.id, current, warmEdit, warmUps[warmEdit].at)
      setEditingWarm(undefined)
      setDraft(undefined)
    })

  const postpone = () =>
    run(async () => {
      if (!ex) return
      setFocus(undefined)
      setDraft(undefined)
      await moveToEnd(workout.id, current, ex.exerciseId)
    })

  // « Machine indisponible » : l'exercice sort de la séance sans la rendre incomplète ; « Reprendre » le rouvre.
  const markUnavailable = () =>
    run(async () => {
      if (!ex) return
      setFocus(undefined)
      setDraft(undefined)
      await setUnavailable(workout.id, current, ex.exerciseId, true)
    })
  const resume = (e: WorkoutExercise, i: number) =>
    run(async () => {
      await setUnavailable(workout.id, i, e.exerciseId, false)
      setFocus(e.exerciseId)
      setEditing(undefined)
      setWarmFor(undefined)
      setEditingWarm(undefined)
      setDraft(undefined)
    })

  const noSets = workout.exercises.every((e) => e.sets.length === 0)
  const finish = () =>
    runOnce(async () => {
      // Sans aucune série, il n'y a rien à garder : la séance ne compte pas et le cycle n'avance pas.
      if (noSets) {
        if (!window.confirm('Aucune série notée : la séance ne sera pas enregistrée. Quitter la séance ?')) return
        await abandonWorkout(workout.id)
        navigate(ROUTES.myProgramme)
        return
      }
      if (!allDone && !window.confirm('Il reste des séries : la séance sera enregistrée sans les 100 XP. Terminer quand même ?')) return
      const result = await finishWorkout(workout.id, new Date())
      navigate(`${ROUTES.workout}?fin=${result.id}`)
    })

  // Passer et C'est fait sous la même garde que Valider : un double toucher ne passe pas le mouvement suivant.
  const moveDone = (status: 'fait' | 'passe') =>
    run(async () => {
      if (block && move) await markMove(workout.id, block, moveAt, move.exerciseId, status, new Date())
    })
  const skipBlock = () =>
    run(async () => {
      if (block) await skipMoves(workout.id, block, new Date())
    })

  async function abandon() {
    if (!window.confirm('Abandonner la séance ? Les séries notées seront effacées.')) return
    await abandonWorkout(workout.id)
    navigate(ROUTES.myProgramme)
  }

  // Pendant l'échauffement, « Ensuite » montre tous les exercices à faire, celui qui vient compris.
  const later = workout.exercises
    .map((e, i) => ({ e, i }))
    .filter(({ e, i }) => (block === 'warmUp' || i !== current) && open(e) && e.sets.length < e.plannedSets)
  const finished = workout.exercises.map((e, i) => ({ e, i })).filter(({ e, i }) => i !== current && !e.unavailable && e.sets.length >= e.plannedSets)
  const unavailable = workout.exercises.map((e, i) => ({ e, i })).filter(({ e }) => e.unavailable)

  return (
    <main className="page">
      <a className="back" href={`#${ROUTES.myProgramme}`}>‹ Quitter</a>
      <header className="page-head">
        <h1>{workout.name}</h1>
      </header>
      <p className="muted small workout-progress">
        {block
          ? `${block === 'warmUp' ? 'Échauffement' : 'Étirements'} · ${moveAt + 1} sur ${moves.length}`
          : ex
            ? `Exercice ${current + 1} sur ${workout.exercises.length} · ${done} / ${planned}${NBSP}${planned > 1 ? 'séries' : 'série'}`
            : noSets
              ? 'Aucune série faite'
              : 'Toutes les séries sont faites'}
      </p>
      <span className="xp-bar" aria-hidden="true">
        <i style={{ width: `${planned ? Math.round((100 * done) / planned) : 0}%` }} />
      </span>
      {rest && <RestBanner key={rest.startedAt} rest={rest} />}

      {cheer && (
        <p className="record-flash" role="status">
          {cheer}
        </p>
      )}
      {block && move && (
        <div inert={busy}>
          <MoveCard key={`${block}${moveAt}`} move={move} label={block === 'warmUp' ? 'Échauffement' : 'Étirements'} onDone={moveDone} />
          <button type="button" className="link-button move-skip" onClick={skipBlock}>
            {block === 'warmUp' ? 'Passer l’échauffement' : 'Passer les étirements'}
          </button>
        </div>
      )}
      {ex && block !== 'warmUp' && (
        // Pendant le délai de garde, la carte entière ignore les touchers : après Valider elle s'allonge, et le second
        // toucher d'un double toucher tomberait sinon sur « Répétitions : moins » ou dans un champ.
        <section className="card exercise-card" aria-label={`Exercice en cours : ${ex.name}`} inert={busy}>
          <h2 className="exercise-title">{ex.name}</h2>
          <p className="muted small">
            {lastTime ? `La dernière fois${NBSP}: ${formatSets(ex.mode, lastTime)}${best ? ` — record ${formatSet(ex.mode, best)}` : ''}` : `Première fois${NBSP}: ta série servira de référence.`}
          </p>
          {custom ? (
            notes && <p className="muted small exercise-notes">{notes}</p>
          ) : (
            <a className="small demo-link" href={`#${ROUTES.exercises}?exercice=${encodeURIComponent(ex.exerciseId)}&retour=${encodeURIComponent(ROUTES.workout)}`}>
              Voir la démonstration
            </a>
          )}
          {warmUps.length > 0 && (
            <ol className="done-sets warm-sets" aria-label="Échauffements">
              {warmUps.map((s, j) => (
                <li key={s.at + j}>
                  <button
                    type="button"
                    className={`set-row warm-row${warmEdit === j ? ' editing' : ''}`}
                    aria-label={spoken(`Corriger l’échauffement ${j + 1} : ${formatSet(ex.mode, s)}`)}
                    onClick={() => {
                      setEditing(undefined)
                      setWarmFor(undefined)
                      setEditingWarm(warmEdit === j ? undefined : { exerciseId: ex.exerciseId, index: j })
                    }}
                  >
                    <span className="check" aria-hidden="true">✓</span>
                    <span className="set-name">Échauffement {j + 1}</span>
                    <strong>{formatSet(ex.mode, s)}</strong>
                  </button>
                </li>
              ))}
            </ol>
          )}
          {ex.sets.length > 0 && (
            <ol className="done-sets">
              {ex.sets.map((s, j) => (
                <li key={s.at + j}>
                  <button
                    type="button"
                    className={`set-row${editing === j ? ' editing' : ''}`}
                    aria-label={spoken(`Corriger la série ${j + 1} : ${formatSet(ex.mode, s)}${flags[j] ? ', record' : ''}`)}
                    onClick={() => {
                      setEditingWarm(undefined)
                      setEditing(editing === j ? undefined : j)
                    }}
                  >
                    <span className="check" aria-hidden="true">✓</span>
                    <span className="set-name">Série {j + 1}</span>
                    <strong>{formatSet(ex.mode, s)}</strong>
                    {flags[j] && <span className="pill">Record</span>}
                  </button>
                </li>
              ))}
            </ol>
          )}
          {canWarm && !warmMode && (
            <button
              type="button"
              className="link-button warm-add"
              onClick={() => {
                setWarmFor(ex.exerciseId)
                setDraft(undefined)
              }}
            >
              + Série d’échauffement
            </button>
          )}
          <div className={`set-entry${warmMode ? ' warm-entry' : ''}`}>
            <div className="entry-head">
              <span className="cycle-num next" aria-hidden="true">{warmMode ? 'É' : setIndex + 1}</span>
              <strong>{warmMode ? `Échauffement ${warmIndex + 1}` : `Série ${setIndex + 1} sur ${Math.max(slots(ex), ex.sets.length)}`}</strong>
              <span className="muted small">{hint}</span>
            </div>
            <SetInput mode={ex.mode} raw={raw} onChange={(r) => setDraft({ key: slotKey, raw: r })} />
            <button
              type="button"
              className="primary wide"
              disabled={!values}
              onClick={() => {
                // L'iPhone n'autorise le bip de fin de repos qu'après un toucher : on le prépare ici.
                if (editing === undefined && warmEdit === undefined) primeSound()
                save()
              }}
            >
              {warmEdit !== undefined
                ? `Enregistrer l’échauffement ${warmIndex + 1}`
                : warmEntry
                  ? `Valider l’échauffement ${warmIndex + 1}`
                  : editing !== undefined
                    ? `Enregistrer la série ${setIndex + 1}`
                    : `Valider la série ${setIndex + 1}`}
            </button>
            {warmEntry && (
              <>
                <p className="muted small warm-note">Ne compte ni dans les séries ni dans les records.</p>
                {/* Sous la garde : « Plus tard » prend sa place une fois la saisie fermée. */}
                <button
                  type="button"
                  className="link-button"
                  onClick={() =>
                    run(() => {
                      setWarmFor(undefined)
                      setDraft(undefined)
                    })
                  }
                >
                  Annuler
                </button>
              </>
            )}
            {warmEdit !== undefined && (
              <>
                <button type="button" className="link-button danger" onClick={removeWarm}>Retirer cet échauffement</button>
                <button type="button" className="link-button" onClick={() => run(() => setEditingWarm(undefined))}>Annuler la correction</button>
              </>
            )}
            {editing !== undefined && (
              <button type="button" className="link-button" onClick={() => setEditing(undefined)}>Annuler la correction</button>
            )}
          </div>
          {editing === undefined && !warmMode && extra > 0 && (
            <button
              type="button"
              className="link-button"
              onClick={() => setBonus({ ...bonus, [ex.exerciseId]: Math.max(0, ex.sets.length - ex.plannedSets) })}
            >
              {extra > 1 ? 'Retirer les séries en plus' : 'Retirer la série en plus'}
            </button>
          )}
          {editing === undefined && !warmMode && (
            <div className="row workout-actions">
              <button type="button" onClick={() => setBonus({ ...bonus, [ex.exerciseId]: (bonus[ex.exerciseId] ?? 0) + 1 })}>+ Série en plus</button>
              {later.length > 0 && (
                <button type="button" onClick={postpone}>
                  Plus tard
                </button>
              )}
            </div>
          )}
          {editing === undefined && !warmMode && ex.sets.length < ex.plannedSets && (
            <button type="button" className="wide unavailable-button" onClick={markUnavailable}>
              <span className="unavailable-x" aria-hidden="true">✕</span> Machine indisponible
            </button>
          )}
        </section>
      )}

      {later.length > 0 && (
        <>
          <h2 className="section-title" id="next-title">Ensuite</h2>
          <ul className="card cycle-list" aria-labelledby="next-title">
            {later.map(({ e, i }) => (
              <li key={`${i}-${e.exerciseId}`} className="plain-item">
                <span className="cycle-num">{i + 1}</span>
                <span className="cycle-text">{e.name}</span>
                <span className="muted small">{plural(e.plannedSets - e.sets.length, 'série')}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {unavailable.length > 0 && (
        <>
          <h2 className="section-title" id="unavailable-title">Machine indisponible</h2>
          <ul className="card cycle-list" aria-labelledby="unavailable-title">
            {unavailable.map(({ e, i }) => (
              <li key={`${i}-${e.exerciseId}`} className="plain-item">
                <span className="unavailable-x" aria-hidden="true">✕</span>
                <span className="cycle-text">
                  {e.name}
                  <span className="muted small">{e.sets.length > 0 ? formatSets(e.mode, e.sets) : 'Pas fait'}</span>
                </span>
                <button type="button" aria-label={`Reprendre ${e.name}`} onClick={() => resume(e, i)}>
                  Reprendre
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {finished.length > 0 && (
        <>
          <h2 className="section-title" id="done-title">Faits</h2>
          <ul className="card cycle-list" aria-labelledby="done-title">
            {finished.map(({ e, i }) => (
              <li key={`${i}-${e.exerciseId}`} className="plain-item">
                <span className="check" aria-hidden="true">✓</span>
                <span className="cycle-text">
                  {e.name}
                  <span className="muted small">{formatSets(e.mode, e.sets)}</span>
                </span>
                {recordFlags(e.mode, pastSets(e, history), e.sets).some(Boolean) && <span className="pill">Record</span>}
                <button
                  type="button"
                  aria-label={`Rouvrir ${e.name}`}
                  onClick={() => {
                    setBonus({ ...bonus, [e.exerciseId]: Math.max(bonus[e.exerciseId] ?? 0, e.sets.length + 1 - e.plannedSets) })
                    setFocus(e.exerciseId)
                    setEditing(undefined)
                    setEditingWarm(undefined)
                    setDraft(undefined)
                  }}
                >
                  Rouvrir
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <button type="button" className={`wide ${allDone && !noSets ? 'primary' : 'ghost-button'}`} onClick={finish}>Terminer la séance</button>
      <button type="button" className="link-button danger abandon" onClick={abandon}>Abandonner</button>
    </main>
  )
}
