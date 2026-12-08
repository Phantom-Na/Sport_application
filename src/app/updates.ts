export interface UpdateEvents {
  /** Une nouvelle version se télécharge (true), ou ce téléchargement est terminé ou abandonné (false). */
  downloading: (downloading: boolean) => void
  /** Une nouvelle version est téléchargée et attend de remplacer celle qui tourne. */
  ready: () => void
}

/** Écart minimal entre deux recherches de nouvelle version, et rythme des recherches quand l'appli reste ouverte. */
const MIN_INTERVAL_MS = 5 * 60_000
const HOURLY_MS = 60 * 60_000

/**
 * Sur iPhone, l'appli posée sur l'écran d'accueil reprend là où elle était sans redémarrer : le navigateur ne
 * cherche alors jamais de nouvelle version. On la cherche donc à chaque retour dans l'appli, on signale son
 * téléchargement (images comprises, il peut durer), puis qu'elle est prête.
 * « Prête » est signalé ici, et pas seulement par la bibliothèque PWA : celle-ci ne suit qu'une mise à jour par
 * lancement, et un téléchargement interrompu (appli quittée, réseau perdu) lui ferait manquer les suivants.
 * Seules les mises à jour comptent : au tout premier lancement (aucune version en place), rien n'est signalé.
 * On cherche aussi quand le réseau revient, et toutes les heures si l'appli reste ouverte, mais jamais plus d'une
 * fois toutes les 5 minutes (chaque recherche télécharge le service worker, ~35 Ko).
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
  let lastCheck = -Infinity
  const check = () => {
    if (document.visibilityState !== 'visible') return
    if (!reg.installing) on.downloading(false) // une fin de téléchargement manquée ne laisse pas le bandeau affiché
    announceWaiting()
    const now = Date.now()
    if (now - lastCheck < MIN_INTERVAL_MS) return
    lastCheck = now
    reg.update().catch(() => {
      lastCheck = -Infinity // hors ligne : la prochaine occasion réessaie sans attendre
    })
  }

  track(reg.installing)
  announceWaiting()
  reg.addEventListener('updatefound', found)
  document.addEventListener('visibilitychange', check)
  window.addEventListener('online', check)
  const hourly = window.setInterval(check, HOURLY_MS)
  return () => {
    reg.removeEventListener('updatefound', found)
    document.removeEventListener('visibilitychange', check)
    window.removeEventListener('online', check)
    window.clearInterval(hourly)
    for (const stop of [...stops]) stop()
  }
}

/** Recharge la page (à part pour que les tests puissent l'observer : jsdom ne recharge pas). */
export const reloadPage = () => window.location.reload()
