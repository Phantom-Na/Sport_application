import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { reloadPage, watchForUpdates } from './updates'

export function UpdatePrompt() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()
  const [downloading, setDownloading] = useState(false)
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_url, reg) => reg && setRegistration((r) => r ?? reg) })

  useEffect(() => {
    // L'enregistrement peut attendre la fin d'un téléchargement lancé dès l'ouverture : on ne l'attend pas.
    let alive = true
    navigator.serviceWorker
      ?.getRegistration()
      .then((reg) => alive && reg && setRegistration((r) => r ?? reg))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  useEffect(
    () => (registration ? watchForUpdates(registration, { downloading: setDownloading, ready: () => setNeedRefresh(true) }) : undefined),
    [registration, setNeedRefresh],
  )

  const update = () => {
    const sw = navigator.serviceWorker
    // Page encore sans version en place, ou plus rien en attente : la nouvelle version est déjà active, recharger suffit.
    if (registration && (!sw?.controller || !registration.waiting)) return reloadPage()
    // Dès que la nouvelle version a pris la main, on recharge pour utiliser son code (la bibliothèque ne le fait
    // que pour les mises à jour qu'elle a suivies elle-même).
    sw?.addEventListener('controllerchange', reloadPage, { once: true })
    void updateServiceWorker(true)
  }

  if (needRefresh)
    return (
      <div className="banner update" role="status">
        <span>Nouvelle version disponible</span>{' '}
        <button className="primary" onClick={update}>
          Mettre à jour
        </button>
      </div>
    )
  if (downloading)
    return (
      <div className="banner update" role="status">
        <span>Téléchargement de la nouvelle version… Garde l'appli ouverte.</span>
      </div>
    )
  return null
}
