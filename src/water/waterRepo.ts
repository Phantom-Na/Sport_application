import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { latestWeighIn } from '../weight/weightRepo'

/** Au plus 20 L notés par jour. */
export const WATER_MAX_ML = 20000
/** Cible sans saisie ni pesée. */
export const WATER_DEFAULT_ML = 2500
const ML_PER_KG = 35

export async function getWaterMl(date: string): Promise<number> {
  return (await db.water.get(date))?.ml ?? 0
}

/**
 * Ajoute (ou retire) de l'eau au jour `date`, entre 0 et 20 L, et renvoie la nouvelle quantité. Lecture et écriture
 * dans une même transaction : deux touchers rapides s'additionnent, aucun n'est perdu.
 */
export async function addWater(date: string, deltaMl: number): Promise<number> {
  return db.transaction('rw', db.water, async () => {
    const ml = Math.min(WATER_MAX_ML, Math.max(0, (await getWaterMl(date)) + deltaMl))
    await db.water.put({ date, ml })
    return ml
  })
}

/** Cible du jour : celle saisie au profil, sinon 35 ml par kilo de la dernière pesée (au dixième de litre), sinon 2,5 L. */
export function waterTargetMl(manualMl: number | undefined, latestKg: number | undefined): number {
  if (manualMl !== undefined) return manualMl
  if (latestKg === undefined) return WATER_DEFAULT_ML
  return Math.round((latestKg * ML_PER_KG) / 100) * 100
}

export function useWaterTargetMl(): number | undefined {
  return useLiveQuery(async () => waterTargetMl((await db.profile.get('me'))?.waterMl, (await latestWeighIn())?.kg))
}

/** 1250 → « 1,25 » ; 2600 → « 2,6 ». */
export function fmtLiters(ml: number): string {
  return (ml / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })
}
