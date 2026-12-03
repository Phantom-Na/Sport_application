import { useRegisterSW } from 'virtual:pwa-register/react'

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  if (!needRefresh) return null
  return (
    <div className="banner update" role="status">
      <span>Nouvelle version disponible</span>{' '}
      <button className="primary" onClick={() => updateServiceWorker(true)}>
        Mettre à jour
      </button>
    </div>
  )
}
