// Suggestions d'étirements pour une séance. Ce fichier lit la bibliothèque : seul le choix d'exercice l'importe.
import type { CustomExercise } from '../db/types'
import { EXERCISES, GROUPS, exercisesOf, type Exercise, type MuscleGroup } from '../programme/exercises'

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]))
const byName = (a: Exercise, b: Exercise) => a.name.localeCompare(b.name, 'fr')

/** Exercices de cardio de la bibliothèque, par ordre alphabétique. */
export const CARDIO: Exercise[] = EXERCISES.filter((e) => e.category === 'cardio').sort(byName)

/**
 * Pour chaque groupe musculaire que travaille la séance (muscles principaux des exercices de la bibliothèque, groupe des
 * exercices perso), dans l'ordre des groupes : ses étirements, chacun sous le premier groupe qui le contient.
 */
export function suggestedStretches(exercises: { exerciseId: string }[], customs: CustomExercise[]): { group: MuscleGroup; stretches: Exercise[] }[] {
  const muscles = new Set<string>()
  const groupIds = new Set<string>()
  for (const { exerciseId } of exercises) {
    BY_ID.get(exerciseId)?.primary.forEach((m) => muscles.add(m))
    const group = customs.find((c) => c.id === exerciseId)?.group
    if (group) groupIds.add(group)
  }
  const seen = new Set<string>()
  const out: { group: MuscleGroup; stretches: Exercise[] }[] = []
  for (const group of GROUPS) {
    if (!groupIds.has(group.id) && !group.muscles.some((m) => muscles.has(m))) continue
    const stretches = exercisesOf(group).filter((e) => e.category === 'stretching' && !seen.has(e.id)).sort(byName)
    stretches.forEach((e) => seen.add(e.id))
    if (stretches.length > 0) out.push({ group, stretches })
  }
  return out
}
