// Bibliothèque d'exercices : groupe musculaire → famille d'exercices → variantes.
// Données et illustrations : RepDB, version gratuite, avec la mention obligatoire « Exercise data by RepDB (repdb.co) »
// (https://github.com/RepDB/exercise-dataset, LICENSE-DATA.md). data/exercises.json reprend, pour la version figée
// indiquée dans son champ « source », les 708 exercices avec leurs textes traduits en français. Quelques étapes ont été
// corrigées, et les conseils de 563 exercices sont remplacés par nos fiches (advice.ts).
// Les images ne sont pas dans le dépôt : scripts/repdb/fetch-images.ts les télécharge avant la construction.
import data from './data/exercises.json'
import { type MuscleGroup, type RepdbMuscle } from './groups'

export { GROUPS, type MuscleGroup, type RepdbMuscle } from './groups'

/** Zones de la silhouette Open-Muscle-Map (attribut data-muscle-id). */
export type MapZone =
  | 'pectoralis_major' | 'anterior_deltoid' | 'lateral_deltoid' | 'posterior_deltoid' | 'posterior_rotator_cuff'
  | 'biceps_brachii' | 'brachialis' | 'triceps_brachii' | 'forearm_flexors' | 'forearm_extensors' | 'latissimus_dorsi'
  | 'trapezius' | 'erector_spinae' | 'rectus_abdominis' | 'external_oblique' | 'serratus_anterior' | 'gluteus_maximus'
  | 'gluteus_medius' | 'tensor_fasciae_latae' | 'rectus_femoris' | 'vastus_lateralis' | 'vastus_medialis'
  | 'biceps_femoris' | 'medial_hamstrings' | 'hip_adductors' | 'iliopsoas' | 'gastrocnemius' | 'soleus'
  | 'tibialis_anterior'

export const MUSCLE_NAMES: Record<RepdbMuscle, string> = {
  pectoralis_major: 'Pectoraux',
  anterior_deltoid: 'Épaules (avant)',
  lateral_deltoid: 'Épaules (côté)',
  posterior_deltoid: 'Épaules (arrière)',
  infraspinatus_teres_minor: 'Infra-épineux et petit rond',
  supraspinatus: 'Sus-épineux',
  biceps_brachii: 'Biceps',
  brachialis: 'Brachial',
  triceps_brachii: 'Triceps',
  brachioradialis: 'Brachio-radial',
  forearm_flexors: 'Avant-bras (fléchisseurs)',
  forearm_extensors: 'Avant-bras (extenseurs)',
  forearms: 'Avant-bras',
  latissimus_dorsi: 'Grand dorsal',
  rhomboids: 'Rhomboïdes',
  trapezius: 'Trapèzes',
  erector_spinae: 'Lombaires',
  quadratus_lumborum: 'Carré des lombes',
  rectus_abdominis: 'Grand droit (abdominaux)',
  obliques: 'Obliques',
  transverse_abdominis: 'Transverse',
  serratus_anterior: 'Dentelé antérieur',
  gluteus_maximus: 'Grand fessier',
  gluteus_medius: 'Moyen fessier',
  quadriceps: 'Quadriceps',
  hamstrings: 'Ischio-jambiers',
  adductors: 'Adducteurs',
  abductors: 'Abducteurs',
  hip_flexors: 'Fléchisseurs de hanche',
  gastrocnemius: 'Gastrocnémien (mollet)',
  soleus: 'Soléaire',
  tibialis_anterior: 'Tibial antérieur',
}

/** Zones à colorer pour chaque muscle ; la silhouette n'a pas de zone propre pour certains muscles profonds. */
export const MAP_ZONES: Record<RepdbMuscle, MapZone[]> = {
  pectoralis_major: ['pectoralis_major'],
  anterior_deltoid: ['anterior_deltoid'],
  lateral_deltoid: ['lateral_deltoid'],
  posterior_deltoid: ['posterior_deltoid'],
  infraspinatus_teres_minor: ['posterior_rotator_cuff'],
  supraspinatus: ['posterior_rotator_cuff'],
  biceps_brachii: ['biceps_brachii'],
  brachialis: ['brachialis'],
  triceps_brachii: ['triceps_brachii'],
  brachioradialis: ['forearm_extensors'],
  forearm_flexors: ['forearm_flexors'],
  forearm_extensors: ['forearm_extensors'],
  forearms: ['forearm_flexors', 'forearm_extensors'],
  latissimus_dorsi: ['latissimus_dorsi'],
  rhomboids: ['trapezius'],
  trapezius: ['trapezius'],
  erector_spinae: ['erector_spinae'],
  quadratus_lumborum: ['erector_spinae'],
  rectus_abdominis: ['rectus_abdominis'],
  obliques: ['external_oblique'],
  transverse_abdominis: ['rectus_abdominis'],
  serratus_anterior: ['serratus_anterior'],
  gluteus_maximus: ['gluteus_maximus'],
  gluteus_medius: ['gluteus_medius'],
  quadriceps: ['rectus_femoris', 'vastus_lateralis', 'vastus_medialis'],
  hamstrings: ['biceps_femoris', 'medial_hamstrings'],
  adductors: ['hip_adductors'],
  abductors: ['gluteus_medius', 'tensor_fasciae_latae'],
  hip_flexors: ['iliopsoas'],
  gastrocnemius: ['gastrocnemius'],
  soleus: ['soleus'],
  tibialis_anterior: ['tibialis_anterior'],
}

export type Category = 'strength' | 'stretching' | 'cardio' | 'olympic' | 'plyometrics'

export const CATEGORY_NAMES: Record<Category, string> = {
  strength: 'Musculation',
  stretching: 'Étirement',
  cardio: 'Cardio',
  olympic: 'Haltérophilie',
  plyometrics: 'Pliométrie',
}

export interface Exercise {
  /** Identifiant RepDB, aussi nom de ses images. */
  id: string
  /** Famille de variantes (groupe de variation RepDB) ; l'identifiant de l'exercice s'il n'en a pas. */
  family: string
  name: string
  category: Category
  primary: RepdbMuscle[]
  secondary: RepdbMuscle[]
  /** Départ et effort, ou une seule illustration. */
  images: ['start', 'peak'] | ['main']
  steps: string[]
  tips: string[]
}

export const EXERCISES = data.exercises as Exercise[]
/** Nom français de chaque famille qui regroupe plusieurs exercices. */
export const FAMILY_NAMES: Record<string, string> = data.families

/** Chemins des illustrations, relatifs à la racine du site. */
export const exerciseImages = (e: Exercise): string[] => e.images.map((k) => `exos/${e.id}-${k}.webp`)

/** Exercices dont un muscle principal appartient au groupe (sans muscle principal : la relaxation). */
export function exercisesOf(g: MuscleGroup): Exercise[] {
  if (g.muscles.length === 0) return EXERCISES.filter((e) => e.primary.length === 0)
  return EXERCISES.filter((e) => e.primary.some((m) => g.muscles.includes(m)))
}

export interface Family {
  id: string
  /** Nom de la famille, ou celui de l'exercice s'il est seul de sa famille dans ce groupe. */
  title: string
  /** Exercice principal de la famille en tête, puis les autres par ordre alphabétique. */
  variants: Exercise[]
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'fr')

/** Familles d'exercices du groupe, dans l'ordre alphabétique ; chacune ne garde que ses variantes qui travaillent ce groupe. */
export function familiesOf(g: MuscleGroup): Family[] {
  const members = new Map<string, Exercise[]>()
  for (const e of exercisesOf(g)) members.set(e.family, [...(members.get(e.family) ?? []), e])
  const families = [...members].map(([id, list]): Family => {
    const variants = list.sort((a, b) => Number(b.id === id) - Number(a.id === id) || byName(a, b))
    return { id, title: variants.length > 1 ? (FAMILY_NAMES[id] ?? variants[0].name) : variants[0].name, variants }
  })
  return families.sort((a, b) => a.title.localeCompare(b.title, 'fr'))
}
