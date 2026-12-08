import { useRef, useState } from 'react'

/** Délai de garde des boutons qui restent en place en changeant de sens (Valider la série suivante, ✕ de l'exercice suivant). */
export const TAP_GUARD_MS = 400

/**
 * Empêche un double toucher de lancer deux fois la même action asynchrone.
 * Renvoie [occupé, lancer] : tant que l'action tourne, les appels suivants sont ignorés.
 * `guardMs` prolonge ce blocage après le toucher : l'écran se met à jour en quelques millisecondes, et le second
 * toucher d'un double toucher (100 à 300 ms plus tard) tomberait sinon sur le bouton de la série ou de l'exercice suivant.
 */
export function useInFlight(guardMs = 0): [boolean, (action: () => unknown) => Promise<void>] {
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const run = async (action: () => unknown) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    const started = performance.now()
    const release = () => {
      running.current = false
      setBusy(false)
    }
    try {
      await action()
    } finally {
      const left = guardMs - (performance.now() - started)
      if (left > 0) setTimeout(release, left)
      else release()
    }
  }
  return [busy, run]
}
