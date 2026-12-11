import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { formatSeconds } from './format'
import { clock, type RestState } from './rest'
import { beep, useWakeLock } from './restSignals'

/** Un bip seulement si la fin est vue en direct : pas de bip rattrapé au retour dans l'appli. */
const LIVE_MS = 1500

/**
 * Bandeau du repos en cours, en haut de la séance. Le temps restant se recalcule depuis l'heure de la dernière série :
 * il reste juste après un passage dans une autre appli. « +30 s » et « Passer » ne valent que pour ce repos-ci (la séance
 * remonte le bandeau avec une nouvelle clé à chaque série validée).
 */
export function RestBanner({ rest }: { rest: RestState }) {
  const [now, setNow] = useState(() => Date.now())
  const [extra, setExtra] = useState(0)
  const [skipped, setSkipped] = useState(false)
  const beeped = useRef(false)
  const total = rest.duration + extra
  const end = rest.startedAt + total * 1000
  const running = !skipped && now < end
  useWakeLock(running)

  // Le repos peut changer sans nouvelle série (« Plus tard », « Rouvrir ») : on repart de l'heure réelle, et une fin à
  // nouveau à venir aura son bip.
  useLayoutEffect(() => {
    const t = Date.now()
    setNow(t)
    if (t < end) beeped.current = false
  }, [end])

  useEffect(() => {
    if (!running) return
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t >= end && t - end <= LIVE_MS && document.visibilityState === 'visible' && !beeped.current) {
        beeped.current = true
        beep()
      }
    }
    const id = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [running, end])

  if (skipped) return null
  const left = Math.max(0, Math.ceil((end - now) / 1000))
  // Mêmes rangées pendant le repos et une fois fini : le bandeau garde sa hauteur et rien ne saute sous le doigt.
  return (
    <section className={`rest-band${running ? '' : ' done'}`} aria-label="Repos">
      <div className="rest-top">
        <span className="rest-what">
          <span>{running ? (rest.kind === 'series' ? `Repos avant la série ${rest.nextSet}` : "Repos avant l'exercice suivant") : "Repos terminé, c'est reparti !"}</span>
          {running && <small>{rest.nextName}</small>}
        </span>
        {running && (
          <span className="rest-time" role="timer" aria-label={`${formatSeconds(left)} de repos restantes`}>
            {clock(left)}
          </span>
        )}
      </div>
      <span className="rest-bar" aria-hidden="true">
        <i style={{ width: `${running ? Math.round((100 * left) / total) : 0}%` }} />
      </span>
      <div className="rest-actions">
        {running ? (
          <>
            <button type="button" onClick={() => setExtra(extra + 30)}>+30 s</button>
            <button type="button" onClick={() => setSkipped(true)}>Passer</button>
          </>
        ) : (
          <p className="rest-next">{`Série ${rest.nextSet} · ${rest.nextName}`}</p>
        )}
      </div>
      <span className="sr-only" role="status">{running ? '' : 'Repos terminé'}</span>
    </section>
  )
}
