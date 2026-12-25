import type { Swim } from '../db/types'
import { recordsOf } from '../running/records'
import { runsInOrder, startOf, type Effort } from '../running/runs'
import { currentStage, passStages, type Stages } from '../workout/stages'

/** Les traversées à la nage, l'une après l'autre, chacune depuis zéro. `from` et `to` : les deux rives. */
export const CROSSINGS = [
  { name: 'Alcatraz', meters: 2500, where: 'San Francisco', from: 'Alcatraz', to: 'San Francisco' },
  { name: 'Dardanelles', meters: 4500, where: 'Turquie', from: 'Europe', to: 'Asie' },
  { name: 'Bosphore', meters: 6500, where: 'Istanbul', from: 'Asie', to: 'Europe' },
  { name: 'La Seine olympique', meters: 10_000, where: 'Paris', from: 'Départ', to: 'Arrivée' },
  { name: 'Gibraltar', meters: 14_400, where: 'Espagne et Maroc', from: 'Espagne', to: 'Maroc' },
  { name: 'Tsugaru', meters: 19_500, where: 'Japon', from: 'Honshu', to: 'Hokkaido' },
  { name: 'Détroit de Cook', meters: 22_500, where: 'Nouvelle-Zélande', from: 'Île du Nord', to: 'Île du Sud' },
  { name: 'Catalina', meters: 32_300, where: 'Californie', from: 'Île de Catalina', to: 'Los Angeles' },
  { name: 'La Manche', meters: 33_500, where: 'Angleterre et France', from: 'Angleterre', to: 'France' },
  { name: 'Canal du Nord', meters: 34_500, where: 'Irlande et Écosse', from: 'Irlande', to: 'Écosse' },
  { name: 'Tour de Manhattan', meters: 45_900, where: 'New York', from: 'Départ', to: 'Arrivée' },
  { name: 'Lac Léman', meters: 70_000, where: 'Suisse et France', from: 'Chillon', to: 'Genève' },
]

/** Où l'on en est, recalculé depuis toutes les séances dans l'ordre des départs. */
export const crossing = (swims: Swim[]): Stages => passStages(runsInOrder(swims), CROSSINGS.map((c) => c.meters))
/** Rang de la traversée en cours ; la dernière quand tout est fait. */
export const currentCrossing = (s: Stages) => currentStage(s, CROSSINGS.length)

/** Secondes aux 100 m, arrondies comme à l'affichage. */
export const paceOf100 = ({ meters, seconds }: Effort): number => Math.round((seconds * 100) / meters)

/** En dessous, l'allure ne compte pas comme record : un sprint suffirait. */
export const MIN_TIMED_METERS = 400

export type SwimRecordKind = 'distance' | 'pace'
export const SWIM_RECORDS: SwimRecordKind[] = ['distance', 'pace']

/** Les meilleures marques, et les records battus par chaque séance. */
export const swimRecords = (swims: Swim[]) =>
  recordsOf(runsInOrder(swims), SWIM_RECORDS, (s) => ({ distance: s.meters, ...(s.meters >= MIN_TIMED_METERS ? { pace: paceOf100(s) } : {}) }), ['pace'])

const MAX_METERS = 50_000
/** Allures possibles, en secondes aux 100 m : au-delà, c'est une faute de frappe (un zéro en trop ou en moins). */
const FASTEST = 42
const SLOWEST = 900

/** Pourquoi une séance ne peut pas être enregistrée, ou `null`. */
export function swimProblem(s: Effort & Pick<Swim, 'date' | 'time'>, now: Date): string | null {
  if (s.meters > MAX_METERS) return 'La distance est limitée à 50 km.'
  const pace = (s.seconds * 100) / s.meters
  if (pace < FASTEST || pace > SLOWEST) return 'Cette allure semble impossible. Vérifie la distance et la durée.'
  if (startOf(s) > now) return 'Le départ est dans le futur.'
  return null
}
