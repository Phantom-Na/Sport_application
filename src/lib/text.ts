/** Espace insécable : un nombre ne se sépare pas de son unité, ni un signe de ponctuation du mot qui le précède. */
export const NBSP = '\u00a0'

/** Texte seulement lu par VoiceOver : il ne passe jamais à la ligne, les espaces insécables de l'affichage n'y servent pas. */
export const spoken = (text: string) => text.replace(/\u00a0/g, ' ')
