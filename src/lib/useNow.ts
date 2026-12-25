import { useEffect, useReducer } from 'react'

/** L'heure qu'il est, relue quand l'appli revient au premier plan : l'iPhone la garde ouverte d'un jour à l'autre. */
export function useNow(): Date {
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])
  return new Date()
}
