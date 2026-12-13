/**
 * Ouvre la feuille de partage avec ce fichier. `refused` : le navigateur l'a refusée (sur iPhone, NotAllowedError
 * quand le toucher est trop loin, le temps de préparer un gros fichier) ; c'est la page qui décide de la suite.
 */
export async function shareFile(file: File): Promise<'shared' | 'cancelled' | 'refused' | 'unsupported'> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (typeof nav.canShare !== 'function' || typeof nav.share !== 'function' || !nav.canShare({ files: [file] })) return 'unsupported'
  try {
    await nav.share({ files: [file], title: 'Sauvegarde Sport' })
    return 'shared'
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' : 'refused'
  }
}

/** Téléchargement classique, par un lien au nom du fichier. */
export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
