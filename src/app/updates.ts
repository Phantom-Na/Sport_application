export interface UpdateEvents {
  /** Une nouvelle version se télécharge (true), ou ce téléchargement est terminé ou abandonné (false). */
  downloading: (downloading: boolean) => void
  /** Une nouvelle version est téléchargée et attend de remplacer celle qui tourne. */
  ready: () => void
}

/**
 * Sur iPhone, l'appli posée sur l'écran d'accueil reprend là où elle était sans redémarrer : le navigateur ne
 * cherche alors jamais de nouvelle version. On la cherche donc à chaque retour dans l'appli, on signale son
 * téléchargement (images comprises, il peut durer), puis qu'elle est prête.
 * « Prête » est signalé ici, et pas seulement par la bibliothèque PWA : celle-ci ne suit qu'une mise à jour par
 * lancement, et un téléchargement interrompu (appli quittée, réseau perdu) lui ferait manquer les suivants.
 * Seules les mises à jour comptent : au tout premier lancement (aucune version en place), rien n'est signalé.
 * Renvoie la fonction qui arrête la surveillance.
 */
export function watchForUpdates(reg: ServiceWorkerRegistration, on: UpdateEvents): () => void {
  const isUpdate = () => Boolean(navigator.serviceWorker?.controller)
  const stops = new Set<() => void>()

  const announceWaiting = () => {
    if (reg.waiting && isUpdate()) on.ready()
  }
  const track = (sw: ServiceWorker | null) => {
    if (!sw || !isUpdate()) return
    on.downloading(true)
    const settle = () => {
      if (sw.state === 'installing') return
      stop()
      on.downloading(false)
      if (sw.state === 'installed') announceWaiting()
    }
    const stop = () => {
      sw.removeEventListener('statechange', settle)
      stops.delete(stop)
    }
    sw.addEventListener('statechange', settle)
    stops.add(stop)
  }
  const found = () => track(reg.installing)
  const check = () => {
    if (document.visibilityState !== 'visible') return
    if (!reg.installing) on.downloading(false) // une fin de téléchargement manquée ne laisse pas le bandeau affiché
    announceWaiting()
    reg.update().catch(() => {}) // hors ligne : on réessaiera au prochain retour
  }

  track(reg.installing)
  announceWaiting()
  reg.addEventListener('updatefound', found)
  document.addEventListener('visibilitychange', check)
  return () => {
    reg.removeEventListener('updatefound', found)
    document.removeEventListener('visibilitychange', check)
    for (const stop of [...stops]) stop()
  }
}

/** Recharge la page (à part pour que les tests puissent l'observer : jsdom ne recharge pas). */
export const reloadPage = () => window.location.reload()
