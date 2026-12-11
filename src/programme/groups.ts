// Groupes musculaires de la bibliothèque, sans les 708 exercices : le module des séances (chargé sans la bibliothèque)
// s'en sert pour les exercices perso.

/** Muscles tels que RepDB les nomme. */
export type RepdbMuscle =
  | 'pectoralis_major' | 'anterior_deltoid' | 'lateral_deltoid' | 'posterior_deltoid' | 'infraspinatus_teres_minor'
  | 'supraspinatus' | 'biceps_brachii' | 'brachialis' | 'triceps_brachii' | 'brachioradialis' | 'forearm_flexors'
  | 'forearm_extensors' | 'forearms' | 'latissimus_dorsi' | 'rhomboids' | 'trapezius' | 'erector_spinae'
  | 'quadratus_lumborum' | 'rectus_abdominis' | 'obliques' | 'transverse_abdominis' | 'serratus_anterior'
  | 'gluteus_maximus' | 'gluteus_medius' | 'quadriceps' | 'hamstrings' | 'adductors' | 'abductors' | 'hip_flexors'
  | 'gastrocnemius' | 'soleus' | 'tibialis_anterior'

export interface MuscleGroup {
  id: string
  name: string
  /** Muscles principaux qui rangent un exercice dans ce groupe ; aucun pour la relaxation. */
  muscles: RepdbMuscle[]
}

export const GROUPS: MuscleGroup[] = [
  { id: 'pectoraux', name: 'Pectoraux', muscles: ['pectoralis_major'] },
  { id: 'dos', name: 'Dos', muscles: ['latissimus_dorsi', 'rhomboids'] },
  { id: 'lombaires', name: 'Lombaires', muscles: ['erector_spinae', 'quadratus_lumborum'] },
  { id: 'trapezes', name: 'Trapèzes', muscles: ['trapezius'] },
  { id: 'epaules', name: 'Épaules', muscles: ['anterior_deltoid', 'lateral_deltoid', 'posterior_deltoid', 'infraspinatus_teres_minor', 'supraspinatus'] },
  { id: 'biceps', name: 'Biceps', muscles: ['biceps_brachii', 'brachialis'] },
  { id: 'triceps', name: 'Triceps', muscles: ['triceps_brachii'] },
  { id: 'avant-bras', name: 'Avant-bras', muscles: ['forearm_flexors', 'forearm_extensors', 'brachioradialis', 'forearms'] },
  { id: 'abdos', name: 'Abdominaux', muscles: ['rectus_abdominis', 'obliques', 'transverse_abdominis', 'serratus_anterior'] },
  { id: 'quadriceps', name: 'Quadriceps', muscles: ['quadriceps'] },
  { id: 'ischios', name: 'Ischio-jambiers', muscles: ['hamstrings'] },
  { id: 'fessiers', name: 'Fessiers', muscles: ['gluteus_maximus', 'gluteus_medius'] },
  { id: 'mollets', name: 'Mollets et tibias', muscles: ['gastrocnemius', 'soleus', 'tibialis_anterior'] },
  { id: 'adducteurs', name: 'Adducteurs', muscles: ['adductors'] },
  { id: 'abducteurs', name: 'Abducteurs', muscles: ['abductors'] },
  { id: 'hanches', name: 'Fléchisseurs de hanche', muscles: ['hip_flexors'] },
  { id: 'relaxation', name: 'Relaxation', muscles: [] },
]
