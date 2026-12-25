import { db } from '../db/db'
import type { Football } from '../db/types'
import { outingRepo, type OutingInput } from '../running/runsRepo'

export type FootballInput = OutingInput<Football>

/** L'objectif compte des jours : sept au plus. */
export const {
  list: listFootball,
  getGoal: getFootballGoal,
  setGoal: setFootballGoal,
  stepGoal: stepFootballGoal,
  add: addFootball,
  update: updateFootball,
  remove: deleteFootball,
} = outingRepo<Football>(db.football, 'weeklyFootball', { copy: 'weeklyGoal', start: 2, min: 1, max: 7, fine: 7, small: 1, big: 1 })
