import type { Table } from 'dexie'
import { db } from '../db/db'
import type { ProgramSetting, Run } from '../db/types'
import type { Outing } from './runs'

/** Ce que l'on saisit d'une sortie. */
export type OutingInput<T extends Outing> = Omit<T, 'id' | 'weeklyGoalKm' | 'weeklyGoal'>
export type RunInput = OutingInput<Run>

interface Goals {
  /** Où l'objectif du moment est copié sur la sortie. */
  copy?: 'weeklyGoalKm' | 'weeklyGoal'
  start: number
  min: number
  max: number
  /** Le pas de l'objectif, plus grand au-delà de `fine` : 40 km de course ne demandent pas trente touchers. */
  fine: number
  small: number
  big: number
}

/** Les sorties d'un sport et son objectif de la semaine. */
export function outingRepo<T extends Outing>(rows: Table, key: ProgramSetting['key'], { copy = 'weeklyGoalKm', start, min, max, fine, small, big }: Goals) {
  const table = rows as Table<T, string>
  const clamp = (km: number) => Math.min(max, Math.max(min, Math.round(km)))
  const getGoal = async (): Promise<number> => (await db.programSettings.get(key))?.value ?? start
  return {
    list: (): Promise<T[]> => table.toArray(),
    getGoal,
    setGoal: async (km: number): Promise<void> => {
      await db.programSettings.put({ key, value: clamp(km) })
    },
    stepGoal: (km: number, dir: -1 | 1): number => clamp(km + dir * ((dir === 1 ? km >= fine : km > fine) ? big : small)),
    add: async (input: OutingInput<T>): Promise<string> => {
      const id = crypto.randomUUID()
      await db.transaction('rw', table, db.programSettings, async () => {
        await table.add({ ...input, id, [copy]: await getGoal() } as unknown as T)
      })
      return id
    },
    /** Remplace ce qui a été saisi ; l'objectif copié à la création ne bouge pas. Sans effet si la sortie n'existe plus. */
    update: async (id: string, input: OutingInput<T>): Promise<void> => {
      await db.transaction('rw', table, async () => {
        const old = await table.get(id)
        if (old) await table.put({ ...input, id, [copy]: (old as Record<string, unknown>)[copy] } as unknown as T)
      })
    },
    remove: (id: string): Promise<void> => table.delete(id),
  }
}

export const {
  list: listRuns,
  getGoal: getRunGoal,
  setGoal: setRunGoal,
  stepGoal: stepRunGoal,
  add: addRun,
  update: updateRun,
  remove: deleteRun,
} = outingRepo<Run>(db.runs, 'weeklyRunKm', { start: 10, min: 1, max: 150, fine: 20, small: 1, big: 5 })
