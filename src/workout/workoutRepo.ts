import { db } from '../db/db'
import type { MoveBlock, ProgramSession, Workout, WorkoutMove, WorkoutSet } from '../db/types'
import { getWeeklyGoal } from './programRepo'
import { owedSets } from './progress'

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
      // Échauffement et étirements, copiés eux aussi ; pas de clé pour une partie vide.
      ...(session.warmUp?.length ? { warmUp: session.warmUp.map((m) => ({ ...m })) } : {}),
      ...(session.stretches?.length ? { stretches: session.stretches.map((m) => ({ ...m })) } : {}),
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

/** Série d'échauffement, tant que l'exercice (vérifié à sa place) n'a aucune série de travail. */
export async function validateWarmUp(id: string, exIndex: number, exerciseId: string, set: Omit<WorkoutSet, 'at'>, now: Date): Promise<void> {
  await editRunning(id, (w) => {
    const ex = w.exercises[exIndex]
    if (ex?.exerciseId !== exerciseId || ex.sets.length > 0) return {}
    return { exercises: w.exercises.map((e, i) => (i === exIndex ? { ...e, warmUpSets: [...(e.warmUpSets ?? []), { ...set, at: now.toISOString() }] } : e)) }
  })
}

/** Corrige ou retire l'échauffement `warmIndex`, reconnu à son heure : un second toucher n'atteint pas le suivant. */
function editWarmUps(id: string, exIndex: number, warmIndex: number, at: string, change: (list: WorkoutSet[]) => WorkoutSet[]): Promise<Workout> {
  return editRunning(id, (w) => {
    const list = w.exercises[exIndex]?.warmUpSets ?? []
    if (list[warmIndex]?.at !== at) return {}
    return { exercises: w.exercises.map((e, i) => (i === exIndex ? { ...e, warmUpSets: change(list) } : e)) }
  })
}

export async function editWarmUp(id: string, exIndex: number, warmIndex: number, at: string, set: Omit<WorkoutSet, 'at'>): Promise<void> {
  await editWarmUps(id, exIndex, warmIndex, at, (list) => list.map((s, j) => (j === warmIndex ? { ...set, at } : s)))
}

export async function removeWarmUp(id: string, exIndex: number, warmIndex: number, at: string): Promise<void> {
  await editWarmUps(id, exIndex, warmIndex, at, (list) => list.filter((_, j) => j !== warmIndex))
}

const movesPatch = (block: MoveBlock, list: WorkoutMove[]): Partial<Workout> => (block === 'warmUp' ? { warmUp: list } : { stretches: list })

/** Mouvement fait ou passé, une fois : rien s'il l'est déjà ou n'est plus à cette place. */
export async function markMove(id: string, block: MoveBlock, index: number, exerciseId: string, status: 'fait' | 'passe', now: Date): Promise<void> {
  await editRunning(id, (w) => {
    const list: WorkoutMove[] = w[block] ?? []
    if (list[index]?.exerciseId !== exerciseId || list[index].status) return {}
    return movesPatch(block, list.map((m, i) => (i === index ? { ...m, status, at: now.toISOString() } : m)))
  })
}

/** « Passer l'échauffement », « Passer les étirements » : tous les mouvements restants. */
export async function skipMoves(id: string, block: MoveBlock, now: Date): Promise<void> {
  await editRunning(id, (w) => {
    const list: WorkoutMove[] = w[block] ?? []
    if (list.every((m) => m.status)) return {}
    return movesPatch(block, list.map((m) => (m.status ? m : { ...m, status: 'passe' as const, at: now.toISOString() })))
  })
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

/**
 * « Machine indisponible » : les séries qui restaient ne sont plus dues ; `false` la retire quand la machine se libère.
 * Rien si l'exercice n'est plus à cette place (double toucher) ou s'il a déjà toutes ses séries.
 */
export async function setUnavailable(id: string, exIndex: number, exerciseId: string, unavailable: boolean): Promise<void> {
  await editRunning(id, (w) => {
    const target = w.exercises[exIndex]
    if (target?.exerciseId !== exerciseId || !!target.unavailable === unavailable) return {}
    if (unavailable && target.sets.length >= target.plannedSets) return {}
    return {
      exercises: w.exercises.map((e, i) => {
        if (i !== exIndex) return e
        if (unavailable) return { ...e, unavailable: true as const }
        const freed = { ...e }
        delete freed.unavailable
        return freed
      }),
    }
  })
}

export async function finishWorkout(id: string, now: Date): Promise<Workout> {
  return editRunning(id, (w) => ({
    endedAt: now.toISOString(),
    // Un exercice à la machine indisponible ne doit que les séries faites avant : la séance compte quand même.
    status: w.exercises.every((e) => e.sets.length >= owedSets(e)) ? 'terminee' : 'incomplete',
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
