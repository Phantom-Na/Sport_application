import { db } from '../db/db'
import type { Ride } from '../db/types'
import { outingRepo } from '../running/runsRepo'

export const {
  list: listRides,
  getGoal: getRideGoal,
  setGoal: setRideGoal,
  stepGoal: stepRideGoal,
  add: addRide,
  update: updateRide,
  remove: deleteRide,
} = outingRepo<Ride>(db.rides, 'weeklyRideKm', { start: 50, min: 5, max: 500, fine: 100, small: 5, big: 10 })
