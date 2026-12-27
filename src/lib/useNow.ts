import { useEffect, useReducer } from 'react'

const nextDay = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()

/** L'heure qu'il est, relue à minuit et quand l'appli revient au premier plan : l'iPhone la garde ouverte d'un jour à l'autre. */
export function useNow(): Date {
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])
  const now = new Date()
  const midnight = nextDay(now)
  useEffect(() => {
    // Une seconde de marge : un minuteur en avance relirait encore la veille, et ne serait pas relancé.
    const timer = setTimeout(refresh, midnight - Date.now() + 1000)
    return () => clearTimeout(timer)
  }, [midnight])
  return now
}
