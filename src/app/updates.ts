/**
 * Sur iPhone, l'appli posée sur l'écran d'accueil reprend là où elle était sans redémarrer : le navigateur ne
 * cherche alors jamais de nouvelle version. On la cherche donc à chaque retour dans l'appli, et on signale son
 * téléchargement (images comprises, il peut durer) jusqu'à ce qu'elle soit prête à être installée.
 * Renvoie la fonction qui arrête la surveillance.
 */
export function watchForUpdates(reg: ServiceWorkerRegistration, onDownloading: (downloading: boolean) => void): () => void {
  const check = () => {
    if (document.visibilityState === 'visible') reg.update().catch(() => {}) // hors ligne : on réessaiera au prochain retour
  }
  const track = (sw: ServiceWorker | null) => {
    if (!sw) return
    onDownloading(true)
    const settle = () => {
      if (sw.state === 'installing') return
      sw.removeEventListener('statechange', settle)
      onDownloading(false)
    }
    sw.addEventListener('statechange', settle)
  }
  const found = () => track(reg.installing)

  track(reg.installing)
  reg.addEventListener('updatefound', found)
  document.addEventListener('visibilitychange', check)
  return () => {
    reg.removeEventListener('updatefound', found)
    document.removeEventListener('visibilitychange', check)
  }
}
