import { ROUTES } from '../app/router'
import { db } from '../db/db'
import { IN_METERS, OutingFormPage, type OutingKind } from '../running/OutingFormPage'
import { formatPace100 } from './format'
import { swimProblem } from './swims'
import { addSwim, deleteSwim, updateSwim } from './swimsRepo'

const SWIM: OutingKind = {
  theme: 'swim-theme',
  routes: { home: ROUTES.swimming, done: ROUTES.swimDone },
  home: 'Natation',
  words: {
    add: 'Noter une séance',
    edit: 'Modifier la séance',
    remove: 'Supprimer cette séance',
    confirm: 'Supprimer la séance de',
    unknown: 'Séance introuvable.',
  },
  speed: { label: 'Ton allure', of: formatPace100 },
  distance: IN_METERS,
  places: true,
  find: (id) => db.swims.get(id),
  problem: swimProblem,
  add: addSwim,
  update: updateSwim,
  remove: deleteSwim,
}

export const SwimFormPage = ({ params }: { params: URLSearchParams }) => <OutingFormPage kind={SWIM} params={params} />
