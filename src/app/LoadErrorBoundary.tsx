import { Component, type ReactNode } from 'react'
import { reloadPage } from './updates'

/**
 * Un écran chargé à part (l'onglet Programme) peut échouer à se charger : hors ligne avant la fin du premier
 * téléchargement, ou fichier remplacé par une publication. Sans ce filet, toute l'appli deviendrait blanche, et
 * l'appli posée sur l'écran d'accueil de l'iPhone n'a pas de bouton pour recharger.
 */
export class LoadErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="page">
        <div className="card" role="alert">
          <p>Impossible de charger cet écran. Vérifie ta connexion, puis recharge l'appli.</p>
          <button className="primary" onClick={reloadPage}>
            Recharger
          </button>
        </div>
      </main>
    )
  }
}
