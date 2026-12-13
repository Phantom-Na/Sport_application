import { db } from '../db/db'
import type { LogMode, MoveBlock, ProgramExercise, ProgramMove, ProgramSession } from '../db/types'
import { MOVE_MAX, MOVE_MIN } from './moves'
import { REST_MAX, REST_STEP } from './rest'

export const DEFAULT_WEEKLY_GOAL = 3
export const DEFAULT_SETS = 3
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)))

/** Mode de saisie proposé à l'ajout (spec 6.3). */
export const defaultMode = (category: string): LogMode => (category === 'stretching' || category === 'cardio' ? 'duree' : 'poids')

export async function listSessions(): Promise<ProgramSession[]> {
  return db.programSessions.orderBy('order').toArray()
}

/** Réécrit `order` de 0 à n−1 dans l'ordre donné. */
async function renumber(list: ProgramSession[]): Promise<void> {
  await db.programSessions.bulkPut(list.map((s, order) => ({ ...s, order })))
}

export async function createSession(name: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.transaction('rw', db.programSessions, async () => {
    const last = await db.programSessions.orderBy('order').last()
    await db.programSessions.add({ id, name: name.trim() || 'Nouvelle séance', order: last ? last.order + 1 : 0, exercises: [] })
  })
  return id
}

export async function renameSession(id: string, name: string): Promise<void> {
  const trimmed = name.trim()
  if (trimmed) await db.programSessions.update(id, { name: trimmed })
}

export async function deleteSession(id: string): Promise<void> {
  await db.transaction('rw', db.programSessions, async () => {
    await db.programSessions.delete(id)
    await renumber(await listSessions())
  })
}

export async function moveSession(id: string, delta: -1 | 1): Promise<void> {
  await db.transaction('rw', db.programSessions, async () => {
    const list = await listSessions()
    const i = list.findIndex((s) => s.id === id)
    const j = i + delta
    if (i === -1 || j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    await renumber(list)
  })
}

async function editExercises(sessionId: string, change: (list: ProgramExercise[]) => ProgramExercise[]): Promise<void> {
  await db.transaction('rw', db.programSessions, async () => {
    const s = await db.programSessions.get(sessionId)
    if (s) await db.programSessions.update(sessionId, { exercises: change([...s.exercises]) })
  })
}

/** Saisie : `mode` s'il est donné (exercice perso), sinon selon la catégorie de la bibliothèque. */
export async function addExercise(sessionId: string, ex: { exerciseId: string; name: string; category?: string; mode?: LogMode }): Promise<void> {
  // Un exercice n'apparaît qu'une fois par séance : séries en plus, records et reprise s'y retrouvent par son identifiant.
  await editExercises(sessionId, (list) =>
    list.some((e) => e.exerciseId === ex.exerciseId) ? list : [...list, { exerciseId: ex.exerciseId, name: ex.name, sets: DEFAULT_SETS, mode: ex.mode ?? defaultMode(ex.category ?? '') }],
  )
}

/** Ne fait rien si l'exercice n'est plus à cette place (double toucher, liste déjà changée). */
export async function removeExercise(sessionId: string, index: number, exerciseId: string): Promise<void> {
  await editExercises(sessionId, (list) => (list[index]?.exerciseId === exerciseId ? list.filter((_, i) => i !== index) : list))
}

export async function moveExercise(sessionId: string, index: number, delta: -1 | 1, exerciseId: string): Promise<void> {
  await editExercises(sessionId, (list) => {
    const j = index + delta
    if (list[index]?.exerciseId !== exerciseId || j < 0 || j >= list.length) return list
    ;[list[index], list[j]] = [list[j], list[index]]
    return list
  })
}

export async function setSets(sessionId: string, index: number, sets: number): Promise<void> {
  await editExercises(sessionId, (list) => list.map((e, i) => (i === index ? { ...e, sets: clamp(sets, 1, 10) } : e)))
}

export async function setMode(sessionId: string, index: number, mode: LogMode): Promise<void> {
  await editExercises(sessionId, (list) => list.map((e, i) => (i === index ? { ...e, mode } : e)))
}

/** Repos arrondi au pas de 15 s, de 0 à 5 min. */
const restValue = (seconds: number) => clamp(Math.round(seconds / REST_STEP) * REST_STEP, 0, REST_MAX)

export async function setRest(sessionId: string, index: number, seconds: number): Promise<void> {
  await editExercises(sessionId, (list) => list.map((e, i) => (i === index ? { ...e, rest: restValue(seconds) } : e)))
}

export async function setRestBetween(sessionId: string, seconds: number): Promise<void> {
  await db.programSessions.update(sessionId, { restBetween: restValue(seconds) })
}

async function editMoves(sessionId: string, block: MoveBlock, change: (list: ProgramMove[]) => ProgramMove[]): Promise<void> {
  await db.transaction('rw', db.programSessions, async () => {
    const s = await db.programSessions.get(sessionId)
    if (!s) return
    const list = change([...(s[block] ?? [])])
    await db.programSessions.update(sessionId, block === 'warmUp' ? { warmUp: list } : { stretches: list })
  })
}

/** Ajoute un mouvement à l'échauffement ou aux étirements ; une fois au plus par partie. */
export async function addMove(sessionId: string, block: MoveBlock, move: ProgramMove): Promise<void> {
  await editMoves(sessionId, block, (list) => (list.some((m) => m.exerciseId === move.exerciseId) ? list : [...list, move]))
}

/** Ne fait rien si le mouvement n'est plus à cette place (double toucher). */
export async function removeMove(sessionId: string, block: MoveBlock, index: number, exerciseId: string): Promise<void> {
  await editMoves(sessionId, block, (list) => (list[index]?.exerciseId === exerciseId ? list.filter((_, i) => i !== index) : list))
}

export async function shiftMove(sessionId: string, block: MoveBlock, index: number, delta: -1 | 1, exerciseId: string): Promise<void> {
  await editMoves(sessionId, block, (list) => {
    const j = index + delta
    if (list[index]?.exerciseId !== exerciseId || j < 0 || j >= list.length) return list
    ;[list[index], list[j]] = [list[j], list[index]]
    return list
  })
}

export async function setMoveSeconds(sessionId: string, block: MoveBlock, index: number, seconds: number): Promise<void> {
  await editMoves(sessionId, block, (list) => list.map((m, i) => (i === index ? { ...m, seconds: clamp(seconds, MOVE_MIN, MOVE_MAX) } : m)))
}

export async function getWeeklyGoal(): Promise<number> {
  return (await db.programSettings.get('weeklyGoal'))?.value ?? DEFAULT_WEEKLY_GOAL
}

export async function setWeeklyGoal(n: number): Promise<void> {
  await db.programSettings.put({ key: 'weeklyGoal', value: clamp(n, 1, 7) })
}
