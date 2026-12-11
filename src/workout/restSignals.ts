import { useEffect } from 'react'

// Fin du repos : un bip (si l'appli est ouverte) et l'écran gardé allumé pendant le repos. Tout est facultatif : sans
// prise en charge, ou si l'iPhone refuse, rien ne se passe et le bandeau suffit.

let audio: AudioContext | undefined

/**
 * À appeler pendant le toucher de « Valider » : l'iPhone n'autorise le son qu'après un toucher. Le mode « ambiant »
 * suit le bouton silencieux et se mêle à la musique en cours sans la couper.
 */
export function primeSound(): void {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'ambient'
    const Context = window.AudioContext as typeof AudioContext | undefined
    if (!Context) return
    audio ??= new Context()
    if (audio.state !== 'running') void audio.resume().catch(() => {})
  } catch {
    // Pas de son : le bandeau suffit.
  }
}

/** Prépare aussi le son au premier toucher n'importe où sur l'écran (après un rechargement, avant le prochain « Valider »). */
export function usePrimeOnTouch(): void {
  useEffect(() => {
    const events = ['touchend', 'click'] as const
    events.forEach((e) => document.addEventListener(e, primeSound))
    return () => events.forEach((e) => document.removeEventListener(e, primeSound))
  }, [])
}

/** Deux bips courts. */
export function beep(): void {
  if (!audio) return
  try {
    // Son suspendu (iPhone après une autre appli ou un verrouillage) : des bips programmés attendraient la reprise et
    // sonneraient au mauvais moment. On tente de relancer, sans bip cette fois.
    if (audio.state !== 'running') {
      void audio.resume().catch(() => {})
      return
    }
    const start = audio.currentTime
    for (const offset of [0, 0.25]) {
      const tone = audio.createOscillator()
      const gain = audio.createGain()
      tone.type = 'sine'
      tone.frequency.value = 880
      gain.gain.setValueAtTime(0.0001, start + offset)
      gain.gain.exponentialRampToValueAtTime(0.4, start + offset + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.15)
      tone.connect(gain).connect(audio.destination)
      tone.start(start + offset)
      tone.stop(start + offset + 0.16)
    }
  } catch {
    // Pas de son : le bandeau suffit.
  }
}

/** Garde l'écran allumé tant que `active` est vrai ; l'iPhone le relâche quand on quitte l'appli, on le redemande au retour. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let stopped = false
    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (stopped) void next.release().catch(() => {})
        else lock = next
      } catch {
        // Refusé (batterie faible, réglage) : l'écran s'éteindra comme d'habitude.
      }
    }
    const onVisibility = () => void request()
    void request()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', onVisibility)
      void lock?.release().catch(() => {})
    }
  }, [active])
}
