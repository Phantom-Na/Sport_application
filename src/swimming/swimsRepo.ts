import { db } from '../db/db'
import type { Swim } from '../db/types'
import { outingRepo } from '../running/runsRepo'

export const {
  list: listSwims,
  getGoal: getSwimGoal,
  setGoal: setSwimGoal,
  stepGoal: stepSwimGoal,
  add: addSwim,
  update: updateSwim,
  remove: deleteSwim,
} = outingRepo<Swim>(db.swims, 'weeklySwimKm', { start: 3, min: 1, max: 50, fine: 10, small: 1, big: 5 })
