import { db } from '../db/db'
import type { ProgramSession, Workout, WorkoutSet } from '../db/types'
import { getWeeklyGoal } from './programRepo'

export async function currentWorkout(): Promise<Workout | undefined> {
  return db.workouts.where('status').equals('en-cours').first()
}

/** Démarre une séance à partir d'un modèle : copie figée du nom, des exercices et de l'objectif. */
export async function startWorkout(session: ProgramSession, now: Date): Promise<string> {
  if (session.exercises.length === 0) throw new Error('Séance sans exercice')
  const id = crypto.randomUUID()
  await db.transaction('rw', db.workouts, db.programSettings, async () => {
    if (await currentWorkout()) throw new Error('Une séance est déjà en cours')
    await db.workouts.add({
      id,
      templateId: session.id,
      name: session.name,
      startedAt: now.toISOString(),
      status: 'en-cours',
      weeklyGoal: await getWeeklyGoal(),
      restBetween: session.restBetween,
      // Un modèle enregistré avant l'interdiction des doublons peut contenir deux fois le même exercice : on n'en garde qu'un.
      exercises: session.exercises.filter((e, i, all) => all.findIndex((x) => x.exerciseId === e.exerciseId) === i).map((e) => ({ exerciseId: e.exerciseId, name: e.name, mode: e.mode, plannedSets: e.sets, sets: [], rest: e.rest })),
    })
  })
  return id
}

async function editRunning(id: string, change: (w: Workout) => Partial<Workout>): Promise<Workout> {
  return db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(id)
    if (!w || w.status !== 'en-cours') throw new Error("Cette séance n'est plus en cours")
    const patch = change(w)
    await db.workouts.update(id, patch)
    return { ...w, ...patch }
  })
}

/** Enregistre aussitôt une série ; au-delà des séries prévues, c'est une série en plus. */
export async function validateSet(id: string, exIndex: number, set: Omit<WorkoutSet, 'at'>, now: Date): Promise<void> {
  await editRunning(id, (w) => ({
    exercises: w.exercises.map((e, i) => (i === exIndex ? { ...e, sets: [...e.sets, { ...set, at: now.toISOString() }] } : e)),
  }))
}

export async function editSet(id: string, exIndex: number, setIndex: number, set: Omit<WorkoutSet, 'at'>): Promise<void> {
  await editRunning(id, (w) => ({
    exercises: w.exercises.map((e, i) =>
      i === exIndex ? { ...e, sets: e.sets.map((s, j) => (j === setIndex ? { ...set, at: s.at } : s)) } : e,
    ),
  }))
}

/** « Plus tard » : l'exercice passe en fin de séance. */
/** Ne fait rien si l'exercice n'est plus à cette place (double toucher). */
export async function moveToEnd(id: string, exIndex: number, exerciseId: string): Promise<void> {
  await editRunning(id, (w) => {
    const moved = w.exercises[exIndex]
    if (moved?.exerciseId !== exerciseId) return {}
    return { exercises: [...w.exercises.filter((_, i) => i !== exIndex), moved] }
  })
}

export async function finishWorkout(id: string, now: Date): Promise<Workout> {
  return editRunning(id, (w) => ({
    endedAt: now.toISOString(),
    status: w.exercises.every((e) => e.sets.length >= e.plannedSets) ? 'terminee' : 'incomplete',
  }))
}

export async function abandonWorkout(id: string): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(id)
    if (w?.status === 'en-cours') await db.workouts.delete(id)
  })
}

export async function listFinished(): Promise<Workout[]> {
  const all = await db.workouts.where('status').anyOf('terminee', 'incomplete').toArray()
  return all.sort((a, b) => (a.endedAt ?? '').localeCompare(b.endedAt ?? ''))
}
