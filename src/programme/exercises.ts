// Bibliothèque d'exercices : groupe musculaire → exercice → variantes.
// Illustrations et données : RepDB, version gratuite, avec la mention obligatoire « Exercise data by RepDB (repdb.co) »
// (https://github.com/RepDB/exercise-dataset, LICENSE-DATA.md). Textes traduits en français.
// Les images ne sont pas dans le dépôt : scripts/repdb/fetch-images.ts les télécharge avant la construction.

export type MuscleId =
  | 'pectoralis_major' | 'anterior_deltoid' | 'lateral_deltoid' | 'posterior_deltoid' | 'triceps_brachii'
  | 'biceps_brachii' | 'brachialis' | 'forearm_flexors' | 'forearm_extensors' | 'latissimus_dorsi' | 'trapezius'
  | 'erector_spinae' | 'rectus_abdominis' | 'external_oblique' | 'gluteus_maximus' | 'gluteus_medius'
  | 'rectus_femoris' | 'vastus_lateralis' | 'vastus_medialis' | 'biceps_femoris' | 'medial_hamstrings'
  | 'gastrocnemius' | 'soleus' | 'hip_adductors' | 'sternocleidomastoid' | 'serratus_anterior'

export const MUSCLE_NAMES: Partial<Record<MuscleId, string>> = {
  pectoralis_major: 'Pectoraux',
  anterior_deltoid: 'Épaules (avant)',
  triceps_brachii: 'Triceps',
  external_oblique: 'Obliques',
  serratus_anterior: 'Dentelé antérieur',
}

export interface Variant {
  id: string
  name: string
  /** Identifiant RepDB des deux images : départ et effort. */
  image: string
  primary: MuscleId[]
  secondary: MuscleId[]
  steps: string[]
  /** Conseil affiché à part, sous les étapes. */
  tip?: string
}

/** Chemins des images de départ et d'effort, relatifs à la racine du site. */
export const variantImages = (v: Variant): [string, string] => [`exos/${v.image}-start.webp`, `exos/${v.image}-peak.webp`]

export interface Exercise {
  id: string
  name: string
  variants: Variant[]
}

export interface MuscleGroup {
  id: string
  name: string
  /** Nombre d'exercices de la base pour ce groupe (muscle principal). */
  count: number
  exercises: Exercise[]
}

const PRESS = { primary: ['pectoralis_major'] as MuscleId[], secondary: ['anterior_deltoid', 'triceps_brachii'] as MuscleId[] }
const CLOSE = { primary: ['triceps_brachii'] as MuscleId[], secondary: ['anterior_deltoid', 'pectoralis_major'] as MuscleId[] }
const REPEAT = 'Répète pour le nombre de répétitions voulu.'

const BENCH: Exercise = {
  id: 'developpe-couche',
  name: 'Développé couché',
  variants: [
    {
      id: 'barre-plat', name: 'Barre, banc plat', image: 'bench-press', ...PRESS,
      steps: [
        'Allonge-toi sur un banc plat, les yeux sous la barre.',
        'Prends la barre un peu plus large que la largeur des épaules.',
        "Sors la barre du support et descends-la jusqu'au milieu de la poitrine.",
        "Pousse la barre jusqu'à avoir les bras tendus.", REPEAT,
      ],
      tip: 'pieds bien à plat au sol, bas du dos légèrement cambré. Pousse avec les jambes pour rester stable.',
    },
    {
      id: 'barre-incline', name: 'Barre, banc incliné', image: 'incline-bench-press', ...PRESS,
      steps: [
        'Allonge-toi sur un banc incliné réglé entre 30 et 45 degrés.',
        'Prends la barre un peu plus large que les épaules et sors-la du support.',
        "Descends la barre jusqu'au haut de la poitrine.",
        "Pousse la barre jusqu'à avoir les bras tendus, puis recommence.",
      ],
      tip: 'omoplates serrées contre le banc, pieds ancrés au sol, fessiers sur le banc. Ne fais pas rebondir la barre sur la poitrine.',
    },
    {
      id: 'barre-pause', name: 'Barre, avec pause', image: 'paused-bench-press', ...PRESS,
      steps: [
        'Allonge-toi sur un banc plat et prends la barre un peu plus large que les épaules.',
        "Sors la barre du support et descends-la jusqu'à la poitrine.",
        "Marque une pause d'une à deux secondes, barre posée sur la poitrine.",
        "Pousse la barre jusqu'à avoir les bras tendus. Contrôle la descente à chaque répétition.", REPEAT,
      ],
      tip: "reste gainé pendant la pause au lieu de laisser la barre s'enfoncer, et touche toujours le même endroit de la poitrine.",
    },
    {
      id: 'barre-serree', name: 'Barre, prise serrée', image: 'close-grip-bench-press', ...CLOSE,
      steps: [
        "Allonge-toi sur un banc plat et prends la barre, mains à largeur d'épaules.",
        "Descends la barre jusqu'au bas de la poitrine, coudes près du corps.",
        "Pousse jusqu'à avoir les bras tendus, puis recommence.",
      ],
      tip: 'coudes rentrés pour faire travailler les triceps au maximum. Ne serre pas trop la prise, pour ménager les poignets.',
    },
    {
      id: 'barre-ez', name: 'Barre EZ', image: 'ez-bar-bench-press', ...PRESS,
      steps: [
        'Allonge-toi sur un banc plat, pieds au sol, mains sur les parties coudées de la barre EZ.',
        'Sors la barre du support et tiens-la au-dessus du bas de la poitrine, bras tendus.',
        "Descends la barre en contrôlant jusqu'au bas de la poitrine.",
        "Pousse la barre jusqu'à avoir les bras tendus.", REPEAT,
      ],
      tip: 'la prise coudée ménage les poignets. Garde les coudes à environ 45 degrés du corps pour protéger les épaules.',
    },
    {
      id: 'halteres-plat', name: 'Haltères, banc plat', image: 'db-bench-press', ...PRESS,
      steps: [
        'Allonge-toi sur un banc plat, un haltère dans chaque main à hauteur de poitrine.',
        "Pousse les haltères vers le haut jusqu'à avoir les bras tendus.",
        'Redescends-les lentement à la position de départ, puis recommence.',
      ],
      tip: 'poignets droits pendant tout le mouvement. Serre les pectoraux en haut.',
    },
    {
      id: 'halteres-incline', name: 'Haltères, banc incliné', image: 'incline-db-press', ...PRESS,
      steps: [
        "Règle le banc à 30 degrés et installe-toi, haltères à hauteur d'épaules.",
        "Pousse les haltères vers le haut en les rapprochant, jusqu'à avoir les bras tendus.",
        "Redescends les haltères à hauteur d'épaules en contrôlant, puis recommence.",
      ],
      tip: 'poignets au-dessus des coudes, omoplates serrées contre le banc. Ne cogne pas les haltères en haut.',
    },
    {
      id: 'halteres-decline', name: 'Haltères, banc décliné', image: 'decline-bench-press', ...PRESS,
      steps: [
        'Règle le banc en position déclinée. Allonge-toi et cale tes pieds.',
        'Tiens un haltère dans chaque main au-dessus de la poitrine, puis descends-les sur les côtés du bas de la poitrine.',
        'Pousse les haltères pour revenir à la position de départ, puis recommence.',
      ],
      tip: 'dos bien à plat sur le banc. Fais-toi aider quand les charges sont lourdes.',
    },
    {
      id: 'halteres-serree', name: 'Haltères, prise serrée', image: 'close-grip-db-bench-press', ...CLOSE,
      steps: [
        "Allonge-toi sur un banc plat et tiens deux haltères collés l'un à l'autre au-dessus de la poitrine.",
        "Descends-les jusqu'à la poitrine en gardant les coudes près du corps.",
        'Pousse vers le haut, puis recommence.',
      ],
      tip: "presse les haltères l'un contre l'autre pendant tout le mouvement, coudes rentrés.",
    },
    {
      id: 'haltere-un-bras', name: 'Haltère, un bras', image: 'single-arm-dumbbell-bench-press',
      primary: ['pectoralis_major', 'triceps_brachii'], secondary: ['anterior_deltoid', 'external_oblique', 'serratus_anterior'],
      steps: [
        'Allonge-toi sur un banc plat, pieds au sol, un haltère dans une main à hauteur de poitrine.',
        "Pose la main libre sur le ventre, ou tends-la sur le côté pour garder l'équilibre.",
        "Pousse l'haltère au-dessus de la poitrine jusqu'à avoir le bras tendu, sans laisser le corps pivoter.",
        "Redescends lentement l'haltère sur le côté de la poitrine.",
        "Fais toutes les répétitions d'un côté, puis change de bras.",
      ],
      tip: 'serre les fessiers et plaque les omoplates contre le banc pour ne pas tourner. Prends une charge que tu tiens à plat sans te tordre.',
    },
    {
      id: 'smith-plat', name: 'Smith, banc plat', image: 'smith-machine-bench-press', ...PRESS,
      steps: [
        'Allonge-toi sur un banc plat placé dans la Smith machine.',
        'Prends la barre un peu plus large que les épaules et déverrouille-la.',
        "Descends la barre en contrôlant jusqu'au milieu de la poitrine, et marque une courte pause sans rebond.",
        "Pousse la barre jusqu'à avoir les bras tendus, puis recommence.",
      ],
      tip: 'place le banc pour que la barre arrive au milieu de la poitrine, pas sur le cou. Omoplates serrées, pieds ancrés au sol.',
    },
    {
      id: 'smith-incline', name: 'Smith, banc incliné', image: 'smith-machine-incline-bench-press',
      primary: ['anterior_deltoid', 'pectoralis_major'], secondary: ['triceps_brachii'],
      steps: [
        'Place un banc incliné entre 30 et 45 degrés dans la Smith machine.',
        'Allonge-toi et prends la barre un peu plus large que les épaules.',
        "Déverrouille la barre et descends-la jusqu'au haut de la poitrine. Marque une courte pause en bas.",
        "Pousse la barre jusqu'à avoir les bras tendus, puis recommence.",
      ],
      tip: 'place le banc pour que la barre arrive sur le haut de la poitrine, pas sur la gorge. Poignets au-dessus des coudes, tête posée sur le banc.',
    },
    {
      id: 'smith-decline', name: 'Smith, banc décliné', image: 'smith-machine-decline-bench-press', ...PRESS,
      steps: [
        'Place un banc décliné dans la machine pour que la barre arrive au bas de la poitrine, et cale tes jambes sous les boudins.',
        'Allonge-toi tête vers le bas, prends la barre paumes vers l’avant, un peu plus large que les épaules, et déverrouille-la.',
        "Descends la barre en contrôlant jusqu'à toucher le bas de la poitrine, coudes à environ 45 degrés du buste.",
        "Pousse la barre jusqu'à avoir les bras tendus, sans verrouiller brutalement les coudes.",
        'À la fin de la série, reverrouille la barre avant de libérer tes jambes.',
      ],
      tip: 'relève-toi lentement entre les séries. Tête plus basse que le cœur, on peut avoir la tête qui tourne.',
    },
  ],
}

/** Tous les groupes musculaires de la base RepDB, avec son nombre d'exercices ; seuls les pectoraux sont remplis pour l'instant. */
export const GROUPS: MuscleGroup[] = [
  { id: 'pectoraux', name: 'Pectoraux', count: 81, exercises: [BENCH] },
  { id: 'dos', name: 'Dos', count: 82, exercises: [] },
  { id: 'lombaires', name: 'Lombaires', count: 45, exercises: [] },
  { id: 'trapezes', name: 'Trapèzes', count: 34, exercises: [] },
  { id: 'epaules', name: 'Épaules', count: 104, exercises: [] },
  { id: 'biceps', name: 'Biceps', count: 45, exercises: [] },
  { id: 'triceps', name: 'Triceps', count: 62, exercises: [] },
  { id: 'avant-bras', name: 'Avant-bras', count: 24, exercises: [] },
  { id: 'abdos', name: 'Abdominaux', count: 100, exercises: [] },
  { id: 'quadriceps', name: 'Quadriceps', count: 124, exercises: [] },
  { id: 'ischios', name: 'Ischio-jambiers', count: 62, exercises: [] },
  { id: 'fessiers', name: 'Fessiers', count: 193, exercises: [] },
  { id: 'mollets', name: 'Mollets', count: 31, exercises: [] },
  { id: 'adducteurs', name: 'Adducteurs', count: 22, exercises: [] },
  { id: 'abducteurs', name: 'Abducteurs', count: 8, exercises: [] },
  { id: 'hanches', name: 'Fléchisseurs de hanche', count: 36, exercises: [] },
]
