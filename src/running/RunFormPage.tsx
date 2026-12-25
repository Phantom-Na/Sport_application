import { ROUTES } from '../app/router'
import { db } from '../db/db'
import { formatPace } from './format'
import { IN_KM, OutingFormPage, type OutingKind } from './OutingFormPage'
import { runProblem } from './runs'
import { addRun, deleteRun, updateRun } from './runsRepo'

const RUN: OutingKind = {
  theme: 'run-theme',
  routes: { home: ROUTES.running, done: ROUTES.runDone },
  home: 'Course à pied',
  words: {
    add: 'Noter une course',
    edit: 'Modifier la course',
    remove: 'Supprimer cette course',
    confirm: 'Supprimer la course de',
    unknown: 'Course introuvable.',
  },
  speed: { label: 'Ton allure', of: formatPace },
  distance: IN_KM,
  find: (id) => db.runs.get(id),
  problem: runProblem,
  add: addRun,
  update: updateRun,
  remove: deleteRun,
}

export const RunFormPage = ({ params }: { params: URLSearchParams }) => <OutingFormPage kind={RUN} params={params} />
