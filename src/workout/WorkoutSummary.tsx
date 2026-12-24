import { useState } from 'react'
import { ROUTES, navigate } from '../app/router'
import { fmt, formatElapsed, formatSet, plural } from './format'
import { doneCount } from './moves'
import { Planet } from './Planet'
import { PLANETS, RANK_XP, computeProgress, finishedInOrder, owedSets, rankOf } from './progress'
import { RankCard } from './RankCard'
import { useProgramData } from './useProgramData'
import { NBSP } from '../lib/text'

/** « Nouvel échelon » (maquette 4), par-dessus l'écran de fin. */
function NewRank({ rank, xp, onClose }: { rank: number; xp: number; onClose: () => void }) {
  const next = rank + 1 < PLANETS.length ? rank + 1 : undefined
  return (
    <div className="new-rank" role="dialog" aria-modal="true" aria-labelledby="new-rank-title">
      <p className="label" id="new-rank-title">Nouvel échelon !</p>
      <div className="new-rank-planet">
        <Planet name={PLANETS[rank]} size={150} />
      </div>
      <p className="new-rank-name">{PLANETS[rank]}</p>
      <p className="muted">{`Échelon ${rank + 1} sur ${PLANETS.length}`}</p>
      <p className="new-rank-text">
        {`Tu as passé le cap des ${fmt(RANK_XP[rank])}${NBSP}XP.`}
        <br />
        <span className="muted">{next !== undefined ? `Prochain échelon${NBSP}: ${PLANETS[next]}, dans ${fmt(RANK_XP[next] - xp)}${NBSP}XP.` : "C'est l'échelon maximal. Bravo !"}</span>
      </p>
      <div className="new-rank-row" aria-hidden="true">
        {PLANETS.slice(0, rank + 1).map((p, i) => <Planet key={p} name={p} size={12 + i * 2} />)}
      </div>
      <button type="button" className="primary wide" autoFocus onClick={onClose}>Continuer</button>
    </div>
  )
}

/** Écran de fin de séance (maquette 3) : expérience gagnée et échelon. */
export function WorkoutSummary({ id }: { id: string }) {
  const data = useProgramData()
  const [closed, setClosed] = useState(false)
  if (!data) return <main className="page" aria-busy="true" />
  const workout = finishedInOrder(data.workouts).find((w) => w.id === id)
  if (!workout)
    return (
      <main className="page">
        <p className="card">Séance introuvable.</p>
        <a className="button-link primary" href={`#${ROUTES.myProgramme}`}>Mon programme</a>
      </main>
    )

  // Expérience jusqu'à cette séance incluse (l'écran reste juste si d'autres séances ont suivi).
  const upTo = finishedInOrder(data.workouts).filter((w) => w.endedAt <= workout.endedAt)
  const progress = computeProgress(upTo)
  const gain = progress.gains.get(workout.id)!
  const before = rankOf(progress.totalXp - gain.xp)
  const after = rankOf(progress.totalXp)
  const complete = workout.status === 'terminee'
  // Les séries d'un exercice à la machine indisponible ne sont plus dues : elles ne manquent pas au compte.
  const planned = workout.exercises.reduce((n, e) => n + owedSets(e), 0)
  const unavailable = workout.exercises.filter((e) => e.unavailable).map((e) => e.name)
  const done = workout.exercises.reduce((n, e) => n + Math.min(e.sets.length, e.plannedSets), 0)
  // Mouvements faits, pour les parties que la séance avait ; ils ne comptent pas dans l'XP.
  const moves = [
    workout.warmUp?.length ? `Échauffement : ${doneCount(workout.warmUp)} sur ${workout.warmUp.length}` : '',
    workout.stretches?.length ? `Étirements : ${doneCount(workout.stretches)} sur ${workout.stretches.length}` : '',
  ].filter(Boolean)

  return (
    <main className="page summary-page">
      <div className="summary-head">
        <p className="label">{complete ? 'Bravo !' : 'C’est noté'}</p>
        <h1 className="summary-title">{complete ? 'Séance terminée' : 'Séance enregistrée'}</h1>
        <p className="muted">{`${workout.name} · ${plural(done, 'série')} sur ${planned} · ${formatElapsed(workout.startedAt, workout.endedAt)}`}</p>
        {moves.length > 0 && <p className="muted small summary-moves">{moves.join(' · ')}</p>}
        {unavailable.length > 0 && <p className="muted small summary-moves">{`Machine indisponible${NBSP}: ${unavailable.join(', ')}`}</p>}
      </div>
      <section className="card highlight" aria-label="Expérience gagnée">
        <div className="xp-head">
          <span className="label">Expérience gagnée</span>
          <strong className="xp-total">{`+${gain.xp} XP`}</strong>
        </div>
        {gain.counted && (
          <div className="xp-line">
            <span>Séance terminée</span>
            <b>+100</b>
          </div>
        )}
        {complete && !gain.counted && (
          <div className="xp-line">
            <span className="muted">Une séance est déjà comptée aujourd’hui : celle-ci est enregistrée, ses records comptent, mais pas les 100 XP.</span>
          </div>
        )}
        {!complete && (
          <div className="xp-line">
            <span className="muted">Séance enregistrée — termine toutes les séries pour gagner les 100 XP</span>
          </div>
        )}
        {gain.records.length > 0 && (
          <div className="xp-line">
            <span>
              {gain.records.length > 1 ? `${gain.records.length} records battus` : '1 record battu'}
              <br />
              <span className="muted small">{gain.records.map((r) => `${r.name} ${formatSet(workout.exercises.find((e) => e.exerciseId === r.exerciseId)?.mode ?? 'poids', r.set)}`).join(' · ')}</span>
            </span>
            <b>{`+${gain.records.length * 10}`}</b>
          </div>
        )}
        {gain.weekBonus && (
          <div className="xp-line">
            <span>{`Objectif de la semaine${NBSP}: ${plural(workout.weeklyGoal, 'séance')}`}</span>
            <b>+100</b>
          </div>
        )}
      </section>
      <RankCard xp={progress.totalXp} link />
      <button type="button" className="primary wide" onClick={() => navigate(ROUTES.myProgramme)}>Terminer</button>
      {after > before && !closed && <NewRank rank={after} xp={progress.totalXp} onClose={() => setClosed(true)} />}
    </main>
  )
}
