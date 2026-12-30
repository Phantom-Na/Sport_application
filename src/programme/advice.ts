// Fiches de conseils par mouvement, écrites pour l'appli (sources dans docs/superpowers/specs/2026-12-30-conseils-musculation-design.md).
// Une fiche vaut pour toutes les variantes d'un même mouvement ; un exercice est dans une fiche au plus.
import data from './data/advice.json'

export interface Study {
  /** Ce que l'étude a montré, avec ses limites. */
  text: string
  source: string
}

export interface AdviceSheet {
  id: string
  /** Identifiants des exercices qui affichent cette fiche. */
  exercises: string[]
  /** Points clés. */
  cues: string[]
  /** L'erreur, puis comment la corriger. */
  mistakes: { what: string; fix: string }[]
  safety?: string
  tip?: string
  /** Clé dans STUDIES. */
  study?: string
}

export const STUDIES: Record<string, Study> = data.studies
export const SHEETS: AdviceSheet[] = data.sheets

const BY_EXERCISE = new Map(SHEETS.flatMap((s) => s.exercises.map((id) => [id, s] as const)))

/** Fiche de conseils d'un exercice ; aucune pour les étirements, le cardio et les postures. */
export const adviceFor = (exerciseId: string): AdviceSheet | undefined => BY_EXERCISE.get(exerciseId)
