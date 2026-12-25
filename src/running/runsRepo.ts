import { db } from '../db/db'
import type { Run } from '../db/types'

export const DEFAULT_RUN_GOAL = 10
const MIN_GOAL = 1
const MAX_GOAL = 150
/** Au-delà, l'objectif avance de 5 km en 5 km : 40 km ne demandent pas trente touchers. */
const FINE_GOAL = 20
const clampGoal = (km: number) => Math.min(MAX_GOAL, Math.max(MIN_GOAL, Math.round(km)))

/** Ce que l'on saisit d'une course. */
export type RunInput = Omit<Run, 'id' | 'weeklyGoalKm'>

export async function listRuns(): Promise<Run[]> {
  return db.runs.toArray()
}

export async function getRunGoal(): Promise<number> {
  return (await db.programSettings.get('weeklyRunKm'))?.value ?? DEFAULT_RUN_GOAL
}

export async function setRunGoal(km: number): Promise<void> {
  await db.programSettings.put({ key: 'weeklyRunKm', value: clampGoal(km) })
}

export function stepRunGoal(km: number, dir: -1 | 1): number {
  const coarse = dir === 1 ? km >= FINE_GOAL : km > FINE_GOAL
  return clampGoal(km + dir * (coarse ? 5 : 1))
}

export async function addRun(input: RunInput): Promise<string> {
  const id = crypto.randomUUID()
  await db.transaction('rw', db.runs, db.programSettings, async () => {
    await db.runs.add({ ...input, id, weeklyGoalKm: await getRunGoal() })
  })
  return id
}

/** Remplace ce qui a été saisi ; l'objectif copié à la création ne bouge pas. Sans effet si la course n'existe plus. */
export async function updateRun(id: string, input: RunInput): Promise<void> {
  await db.transaction('rw', db.runs, async () => {
    const run = await db.runs.get(id)
    if (run) await db.runs.put({ ...input, id, weeklyGoalKm: run.weeklyGoalKm })
  })
}

export async function deleteRun(id: string): Promise<void> {
  await db.runs.delete(id)
}
