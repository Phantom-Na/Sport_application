export const INSTALL_HINT_TEXT =
  "Pour installer l'app : touche Partager, puis « Sur l'écran d'accueil ». Installe-la avant de commencer : ce que tu notes dans Safari n'est pas repris dans l'app installée."

export function shouldShowInstallHint(ua: string, standalone: boolean | undefined, dismissed: boolean): boolean {
  if (dismissed || standalone) return false
  return /iPhone|iPad|iPod/.test(ua)
}
