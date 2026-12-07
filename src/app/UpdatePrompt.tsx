import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { watchForUpdates } from './updates'

export function UpdatePrompt() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()
  const [downloading, setDownloading] = useState(false)
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_url, reg) => setRegistration(reg) })
  useEffect(() => (registration ? watchForUpdates(registration, setDownloading) : undefined), [registration])

  if (needRefresh)
    return (
      <div className="banner update" role="status">
        <span>Nouvelle version disponible</span>{' '}
        <button className="primary" onClick={() => updateServiceWorker(true)}>
          Mettre à jour
        </button>
      </div>
    )
  // Au tout premier lancement, rien à remplacer : seule une mise à jour est annoncée.
  if (downloading && navigator.serviceWorker?.controller)
    return (
      <div className="banner update" role="status">
        <span>Téléchargement de la nouvelle version… Garde l'appli ouverte.</span>
      </div>
    )
  return null
}
