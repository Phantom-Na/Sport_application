import { db } from '../db/db'
import type { CustomExercise, LogMode, ProgramSession } from '../db/types'

// Exercices créés par l'utilisateur. Mon programme et les séances en gardent une copie (identifiant, nom, saisie) :
// la Progression, les records et les échelons marchent sans les relire.

export const CUSTOM_PREFIX = 'perso:'
export const NAME_MAX = 60
export const NOTES_MAX = 300

export const isCustomExercise = (id: string): boolean => id.startsWith(CUSTOM_PREFIX)

/** Sans accents, sans majuscules, apostrophes unifiées, sans espaces autour : pour chercher et comparer les noms. */
export const foldName = (s: string): string =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/’/g, "'").toLowerCase().trim()

export class NameTakenError extends Error {
  constructor(readonly existing: CustomExercise) {
    super(`Tu as déjà un exercice « ${existing.name} ».`)
  }
}

export async function listCustomExercises(): Promise<CustomExercise[]> {
  return (await db.customExercises.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

/** L'exercice perso (autre que `exceptId`) qui porte déjà ce nom. */
export async function findNameClash(name: string, exceptId?: string): Promise<CustomExercise | undefined> {
  const key = foldName(name)
  return (await db.customExercises.toArray()).find((e) => e.id !== exceptId && foldName(e.name) === key)
}

/**
 * Crée ou modifie un exercice perso ; renvoie son id. Refuse un nom déjà pris (`NameTakenError`).
 * Une création qui porte le nom d'un exercice perso supprimé, encore présent dans les séances passées, reprend son id :
 * son historique continue. Un renommage recopie le nom dans les séances de Mon programme.
 */
export async function saveCustomExercise(input: { id?: string; name: string; group?: string; mode: LogMode; notes?: string }): Promise<string> {
  const name = input.name.trim().slice(0, NAME_MAX)
  const notes = input.notes?.trim().slice(0, NOTES_MAX)
  return db.transaction('rw', db.customExercises, db.programSessions, db.workouts, async () => {
    const clash = await findNameClash(name, input.id)
    if (clash) throw new NameTakenError(clash)
    const existing = input.id ? await db.customExercises.get(input.id) : undefined
    const id = existing?.id ?? input.id ?? (await formerId(name)) ?? `${CUSTOM_PREFIX}${crypto.randomUUID()}`
    const row: CustomExercise = { id, name, mode: input.mode }
    if (input.group) row.group = input.group
    if (notes) row.notes = notes
    await db.customExercises.put(row)
    if (existing && existing.name !== name)
      for (const s of await db.programSessions.toArray())
        if (s.exercises.some((e) => e.exerciseId === id))
          await db.programSessions.update(s.id, { exercises: s.exercises.map((e) => (e.exerciseId === id ? { ...e, name } : e)) })
    return id
  })
}

/** Id d'un exercice perso supprimé de ce nom, pris dans la séance la plus récente qui l'a. */
async function formerId(name: string): Promise<string | undefined> {
  const key = foldName(name)
  const workouts = (await db.workouts.toArray()).sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  for (const w of workouts)
    for (const e of w.exercises)
      if (isCustomExercise(e.exerciseId) && foldName(e.name) === key && !(await db.customExercises.get(e.exerciseId))) return e.exerciseId
  return undefined
}

/** Supprime l'exercice perso et le retire de Mon programme ; les séances passées le gardent. */
export async function deleteCustomExercise(id: string): Promise<void> {
  await db.transaction('rw', db.customExercises, db.programSessions, async () => {
    await db.customExercises.delete(id)
    for (const s of await db.programSessions.toArray())
      if (s.exercises.some((e) => e.exerciseId === id))
        await db.programSessions.update(s.id, { exercises: s.exercises.filter((e) => e.exerciseId !== id) })
  })
}

/** Confirmation avant suppression : où il sera retiré, quelles séances se retrouvent vides. */
export function deleteConfirmText(name: string, sessions: ProgramSession[], id: string): string {
  const using = sessions.filter((s) => s.exercises.some((e) => e.exerciseId === id))
  const emptied = using.filter((s) => s.exercises.every((e) => e.exerciseId === id))
  return [
    `Supprimer « ${name} » ?`,
    ...(using.length > 0 ? ['Il sera retiré de Mon programme.'] : []),
    ...emptied.map((s) => `« ${s.name} » n'aura plus aucun exercice.`),
    'Tes séances passées et ta progression ne changent pas.',
  ].join(' ')
}
