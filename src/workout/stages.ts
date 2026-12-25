/** Des étapes franchies l'une après l'autre (les sommets du vélo), chacune depuis zéro. */
export interface Stages {
  /** Mètres faits depuis le début. */
  total: number
  /** Nombre d'étapes franchies. */
  reached: number
  /** Mètres déjà faits sur l'étape suivante. */
  here: number
  /** Pour chaque étape franchie : le jour, et le nombre de sorties qu'elle a demandées. */
  reachedOn: string[]
  outings: number[]
}

/** Avance d'étape en étape, sortie après sortie, de la plus ancienne à la plus récente. */
export function passStages(steps: { date: string; meters: number }[], sizes: readonly number[]): Stages {
  const s: Stages = { total: 0, reached: 0, here: 0, reachedOn: [], outings: [] }
  let outings = 0
  for (const { date, meters } of steps) {
    outings++
    s.total += meters
    s.here += meters
    while (s.reached < sizes.length && s.here >= sizes[s.reached]) {
      s.here -= sizes[s.reached]
      s.reached++
      s.reachedOn.push(date)
      s.outings.push(outings)
      // Les mètres en trop comptent déjà pour l'étape suivante.
      outings = s.here > 0 ? 1 : 0
    }
  }
  return s
}

/** Rang de l'étape en cours ; la dernière quand tout est franchi. */
export const currentStage = (s: Stages, count: number) => Math.min(s.reached, count - 1)
