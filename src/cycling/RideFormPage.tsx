import { ROUTES } from '../app/router'
import { db } from '../db/db'
import { IN_KM, OutingFormPage, type OutingKind } from '../running/OutingFormPage'
import { formatSpeed } from './format'
import { rideProblem } from './rides'
import { addRide, deleteRide, updateRide } from './ridesRepo'

const RIDE: OutingKind = {
  theme: 'bike-theme',
  routes: { home: ROUTES.riding, done: ROUTES.rideDone },
  home: 'Vélo',
  words: {
    add: 'Noter une sortie',
    edit: 'Modifier la sortie',
    remove: 'Supprimer cette sortie',
    confirm: 'Supprimer la sortie de',
    unknown: 'Sortie introuvable.',
  },
  speed: { label: 'Ta vitesse moyenne', of: formatSpeed },
  distance: IN_KM,
  climbs: true,
  find: (id) => db.rides.get(id),
  problem: rideProblem,
  add: addRide,
  update: updateRide,
  remove: deleteRide,
}

export const RideFormPage = ({ params }: { params: URLSearchParams }) => <OutingFormPage kind={RIDE} params={params} />
