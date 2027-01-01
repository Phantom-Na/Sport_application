export type FoodRef = `ciqual:${number}` | `custom:${string}`
/** Vitamines et minéraux suivis (teneurs CIQUAL, en mg ou µg pour 100 g). */
export const MICRO_KEYS = ['calcium', 'iron', 'magnesium', 'potassium', 'zinc', 'vitD', 'vitC', 'vitB12'] as const
export type MicroKey = (typeof MICRO_KEYS)[number]
/** Fibres, sucres et sel (g pour 100 g). */
export const EXTRA_KEYS = ['fiber', 'sugars', 'salt'] as const
export type ExtraKey = (typeof EXTRA_KEYS)[number]
/** Valeurs du « Détail du jour ». */
export type DetailKey = ExtraKey | MicroKey
/** Valeurs qui peuvent manquer ou n'être qu'une somme partielle. */
export type PartialKey = 'protein' | 'carbs' | 'fat' | DetailKey

/** Valeurs pour 100 g. Une clé facultative absente ou `null` : non renseignée. */
export interface Nutrients {
  kcal: number
  protein: number | null
  carbs: number | null
  fat: number | null
  fiber?: number | null
  sugars?: number | null
  salt?: number | null
  micros?: Partial<Record<MicroKey, number | null>>
  /** Valeurs d'une recette où au moins un ingrédient n'avait pas la valeur : somme des seules connues. */
  partial?: PartialKey[]
}
export type Sex = 'male' | 'female'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high' | 'very_high'
export interface Targets {
  kcal: number
  protein: number
  carbs: number
  fat: number
}
export interface Profile {
  id: 'me'
  sex: Sex
  birthDate: string
  heightCm: number
  activity: ActivityLevel
  surplusKcal: number
  proteinGPerKg: number
  fatPct: number
  targets: Targets | null
  manualTargets: boolean
  /** Eau par jour saisie à la main (ml) ; absente : calculée d'après le poids. */
  waterMl?: number
}
export interface CustomFood {
  id: string
  name: string
  per100: Nutrients
  /** Code-barres du produit, sous sa forme enregistrée (voir scan/barcode.ts). Un code n'appartient qu'à un aliment. */
  barcode?: string
  /** Présent : cet aliment est une recette ; `per100` en est calculé (voir recipes/recipesRepo.ts). */
  recipe?: RecipeData
}
/** Ingrédients copiés (comme un repas enregistré), poids une fois cuit et nombre de parts, facultatifs. */
export interface RecipeData {
  items: SavedMealItem[]
  cookedGrams?: number
  servings?: number
}
export interface Portion {
  id: string
  foodRef: FoodRef
  name: string
  grams: number
}
export interface Favorite {
  foodRef: FoodRef
}
/** date 'AAAA-MM-JJ', time 'HH:MM' */
export interface Meal {
  id: string
  date: string
  name: string
  time: string
}
export interface Entry {
  id: string
  mealId: string
  foodRef: FoodRef
  foodName: string
  grams: number
  per100: Nutrients
  createdAt: number
}
export interface SavedMealItem {
  foodRef: FoodRef
  foodName: string
  grams: number
  per100: Nutrients
}
export interface SavedMeal {
  id: string
  name: string
  items: SavedMealItem[]
}
/** Un repas d'une journée type : son nom, son heure et ses aliments copiés. */
export interface DayTemplateMeal {
  name: string
  time: string
  items: SavedMealItem[]
}
/** Une journée entière enregistrée, à remettre sur un jour en un toucher. */
export interface DayTemplate {
  id: string
  name: string
  meals: DayTemplateMeal[]
}
/** Copie de l'aliment relié à un complément, prise au moment où on le relie. */
export interface SupplementFood {
  foodRef: FoodRef
  foodName: string
  grams: number
  per100: Nutrients
}
/** Complément de la liste (ordre choisi par `order`). `dose` n'est qu'affichée. */
export interface Supplement {
  id: string
  name: string
  dose?: string
  order: number
  food?: SupplementFood
}
/** Prise d'un complément un jour donné : copie figée du complément au moment de la coche. id : `${date}|${supplementId}`. */
export interface SupplementIntake {
  id: string
  date: string
  supplementId: string
  name: string
  dose?: string
  food?: { foodName: string; grams: number; per100: Nutrients }
  takenAt: number
}
export interface Expenditure {
  date: string
  kcal: number
}
/** Eau bue un jour donné (date 'AAAA-MM-JJ'), en millilitres. */
export interface WaterRow {
  date: string
  ml: number
}
/** Mensurations : une valeur en cm par mesure (tour de cou, de bras…). */
export type MeasureKey = 'cou' | 'epaules' | 'poitrine' | 'bras' | 'avantBras' | 'taille' | 'hanches' | 'cuisse' | 'mollet'
/** Une fiche de mensurations par date (AAAA-MM-JJ) ; seules les mesures notées sont présentes. */
export interface Measurement {
  id: string
  date: string
  cm: Partial<Record<MeasureKey, number>>
}
export type PhotoPose = 'face' | 'profil' | 'dos'
/** Photo de progression : la vignette (data URL JPEG) et la taille de l'image en grand, rangée à part dans `photoFiles`. */
export interface ProgressPhoto {
  id: string
  date: string
  pose: PhotoPose
  thumb: string
  bytes: number
}
/** Image en grand d'une photo de progression (data URL JPEG), même `id` que dans `photos`. */
export interface PhotoFile {
  id: string
  data: string
}
export interface WeighIn {
  id: string
  date: string
  kg: number
}
/** value : date ISO */
export interface MetaRow {
  key: 'firstUseAt' | 'lastBackupAt'
  value: string
}

/** Programme et séances */
export type LogMode = 'poids' | 'reps' | 'duree'
/** Mouvement d'échauffement ou d'étirement : un exercice de la bibliothèque, tenu `seconds` secondes. */
export interface ProgramMove {
  exerciseId: string
  name: string
  seconds: number
  /** Chemins des illustrations, copiés au choix (le module des séances se charge sans la bibliothèque). */
  images: string[]
}
/** Les deux parties d'une séance faites au minuteur : avant la première série, après la dernière. */
export type MoveBlock = 'warmUp' | 'stretches'
/** Mouvement d'une séance réalisée : fait ou passé une fois pour toutes. */
export interface WorkoutMove extends ProgramMove {
  status?: 'fait' | 'passe'
  at?: string
}
export interface ProgramExercise {
  exerciseId: string
  name: string
  sets: number
  mode: LogMode
  /** Repos entre deux séries de cet exercice, en secondes (absent : 90 s). */
  rest?: number
}
/** Séance-modèle du programme (cycle ordonné par `order`). */
export interface ProgramSession {
  id: string
  name: string
  order: number
  exercises: ProgramExercise[]
  /** Repos entre deux exercices de cette séance, en secondes (absent : 120 s). */
  restBetween?: number
  warmUp?: ProgramMove[]
  stretches?: ProgramMove[]
}
export interface WorkoutSet {
  weight?: number
  reps?: number
  seconds?: number
  at: string
}
export interface WorkoutExercise {
  exerciseId: string
  name: string
  mode: LogMode
  plannedSets: number
  sets: WorkoutSet[]
  /** Séries d'échauffement : à part, elles ne comptent ni dans les séries, ni dans les records. */
  warmUpSets?: WorkoutSet[]
  /** Copie du repos entre séries du modèle au démarrage. */
  rest?: number
  /** « Machine indisponible » : les séries qui restaient ne sont plus dues, la séance peut être terminée sans elles. */
  unavailable?: true
}
export type WorkoutStatus = 'en-cours' | 'terminee' | 'incomplete'
/** Séance réalisée : copie figée du modèle au démarrage. */
export interface Workout {
  id: string
  templateId: string
  name: string
  startedAt: string
  endedAt?: string
  status: WorkoutStatus
  weeklyGoal: number
  exercises: WorkoutExercise[]
  /** Copie du repos entre exercices du modèle au démarrage. */
  restBetween?: number
  warmUp?: WorkoutMove[]
  stretches?: WorkoutMove[]
}
/** Objectifs de la semaine : séances de musculation et de football, kilomètres de course, de vélo et de natation. */
export interface ProgramSetting {
  key: 'weeklyGoal' | 'weeklyRunKm' | 'weeklyRideKm' | 'weeklySwimKm' | 'weeklyFootball'
  value: number
}
export type RunFeeling = 'facile' | 'normal' | 'dur'
/** Course à pied notée après coup ; son jour et sa semaine sont ceux du départ. */
export interface Run {
  id: string
  /** Jour et heure locale du départ. */
  date: string
  time: string
  meters: number
  seconds: number
  feeling?: RunFeeling
  /** Copie de l'objectif de la semaine au moment où la course est notée. */
  weeklyGoalKm: number
}
/** Sortie à vélo, notée comme une course. */
export interface Ride extends Run {
  /** Mètres grimpés (dénivelé positif), s'il y en a. */
  climb?: number
}
/** Séance de natation, notée comme une course. */
export interface Swim extends Run {
  /** En mer ou en lac ; absent : en piscine. */
  openWater?: true
}
/** Match ou entraînement de football, noté après coup ; son jour et sa semaine sont ceux du départ. */
export interface Football {
  id: string
  /** Jour et heure locale du départ. */
  date: string
  time: string
  /** Temps de jeu. */
  minutes: number
  /** Le score, ses buts et ses passes décisives ; absent : un entraînement. */
  match?: { us: number; them: number; goals: number; assists: number }
  feeling?: RunFeeling
  /** Copie de l'objectif de la semaine au moment où la séance est notée. */
  weeklyGoal: number
}
/** Entraînement prévu, une fois ou chaque semaine. */
export interface Plan {
  id: string
  sport: 'musculation' | 'course' | 'velo' | 'natation' | 'football'
  /** Son jour, ou le premier de la répétition, et l'heure locale du début. */
  date: string
  time: string
  /** Durée prévue. */
  minutes: number
  /** Chaque semaine, le même jour. */
  weekly?: true
  /** Dernier jour possible d'une répétition arrêtée ; absent : sans fin. */
  until?: string
  /** Jours retirés de la répétition. */
  skipped?: string[]
  /** La répétition dont cette ligne a été détachée : « et les suivants » les change ensemble. */
  series?: string
}
/** Défi 365 pompes : la même pause pour les deux participants. */
export interface DuelPause {
  /** Premier jour sans pompes. */
  from: string
  /** Jour de la reprise, qui n'est plus en pause ; absent : pause en cours. */
  to?: string
}
/** Le défi : une seule ligne. */
export interface Duel {
  id: 'pompes'
  /** Prénom de l'autre participant. */
  rival?: string
  /** De la plus ancienne à la plus récente, sans se chevaucher. */
  pauses: DuelPause[]
}
/** Ce qui est noté un jour du défi ; son numéro se calcule, il dépend des pauses. */
export interface DuelDay {
  date: string
  /** Pompes de chaque série notée. */
  sets: number[]
  videoSent?: boolean
  videoReceived?: boolean
}
/** Exercice créé par l'utilisateur (identifiant `perso:<uuid>`). */
export interface CustomExercise {
  id: string
  name: string
  /** Identifiant d'un groupe de `GROUPS` ; absent : aucun groupe. */
  group?: string
  /** Saisie proposée quand on l'ajoute à une séance. */
  mode: LogMode
  notes?: string
}
