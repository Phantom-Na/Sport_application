import type { LogMode } from '../db/types'

/** Nom de chaque façon de noter un exercice, dans les menus et sous les exercices perso. */
export const MODE_NAMES: Record<LogMode, string> = { poids: 'Poids × rép.', reps: 'Répétitions', duree: 'Durée' }
