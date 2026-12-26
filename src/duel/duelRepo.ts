import { db } from '../db/db'
import type { Duel, DuelDay, DuelPause } from '../db/types'
import { countOf, duelDay, openPause, pauseFloor, type DuelData } from './duel'

const readRow = async (): Promise<Duel> => (await db.duel.get('pompes')) ?? { id: 'pompes', pauses: [] }

export async function readDuel(): Promise<DuelData> {
  const [{ rival, pauses }, days] = await Promise.all([readRow(), db.duelDays.toArray()])
  return { rival, pauses, days }
}

/** Change ce qui est noté un jour du défi ; `change` reçoit son nombre de pompes. Hors du défi ou en pause, rien. */
const changeDay = (date: string, change: (day: DuelDay, number: number) => DuelDay | undefined) =>
  db.transaction('rw', db.duel, db.duelDays, async () => {
    const number = duelDay(date, (await readRow()).pauses)
    if (typeof number !== 'number') return
    const changed = change((await db.duelDays.get(date)) ?? { date, sets: [] }, number)
    if (changed) await db.duelDays.put(changed)
  })

/** Ajoute une série, sans dépasser le nombre du jour ; sans `count`, tout ce qui reste. */
export const addPushUps = (date: string, count = Infinity) =>
  changeDay(date, (day, number) => {
    const added = Math.min(count, number - countOf(day))
    return added > 0 ? { ...day, sets: [...day.sets, added] } : undefined
  })

/** Retire la dernière série notée. */
export const undoPushUps = (date: string) => changeDay(date, (day) => (day.sets.length ? { ...day, sets: day.sets.slice(0, -1) } : undefined))

export const setVideo = (date: string, video: 'videoSent' | 'videoReceived', on: boolean) => changeDay(date, (day) => ({ ...day, [video]: on }))

const changeDuel = (change: (duel: Duel) => Partial<Duel>) =>
  db.transaction('rw', db.duel, async () => {
    const duel = await readRow()
    await db.duel.put({ ...duel, ...change(duel) })
  })

/** Prénom de l'autre participant ; vide : effacé. */
export const setRival = (name: string) => changeDuel(() => ({ rival: name.trim() || undefined }))

const changePauses = (change: (pauses: DuelPause[]) => DuelPause[]) => changeDuel(({ pauses }) => ({ pauses: change(pauses) }))

/** Commence une pause ce jour-là, s'il est dans le défi et après la dernière reprise. */
export const startPause = (from: string) =>
  changePauses((pauses) => (!openPause(pauses) && from >= pauseFloor(pauses) && typeof duelDay(from, pauses) === 'number' ? [...pauses, { from }] : pauses))

/** Reprend ce jour-là ; reprendre dès le premier jour de la pause l'efface. */
export const endPause = (to: string) =>
  changePauses((pauses) => {
    const open = openPause(pauses)
    if (!open || to < open.from) return pauses
    return to === open.from ? pauses.filter((p) => p !== open) : pauses.map((p) => (p === open ? { ...p, to } : p))
  })

export const deletePause = (from: string) => changePauses((pauses) => pauses.filter((p) => p.from !== from))
