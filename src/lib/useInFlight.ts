import { useRef, useState } from 'react'

/**
 * Empêche un double toucher de lancer deux fois la même action asynchrone.
 * Renvoie [occupé, lancer] : tant que l'action tourne, les appels suivants sont ignorés.
 */
export function useInFlight(): [boolean, (action: () => unknown) => Promise<void>] {
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const run = async (action: () => unknown) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      await action()
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  return [busy, run]
}
