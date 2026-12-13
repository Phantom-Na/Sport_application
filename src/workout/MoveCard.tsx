import { useEffect, useRef, useState } from 'react'
import { ROUTES } from '../app/router'
import type { WorkoutMove } from '../db/types'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import { formatSeconds } from './format'
import { clock } from './rest'
import { beep, primeSound, useWakeLock } from './restSignals'

/** Un bip seulement si la fin est vue en direct : pas de bip rattrapé au retour dans l'appli (comme le repos). */
const LIVE_MS = 1500

/**
 * Carte d'un mouvement d'échauffement ou d'étirement, au minuteur. Le temps restant se recalcule depuis l'heure de
 * départ : il reste juste après un passage dans une autre appli. À zéro, le mouvement est fait ; le suivant attend son
 * « Démarrer » (la séance remonte la carte avec une nouvelle clé). Le compte ne survit pas à un rechargement : le
 * mouvement reste à faire.
 */
export function MoveCard({ move, label, onDone }: { move: WorkoutMove; label: string; onDone: (status: 'fait' | 'passe') => void }) {
  const [startedAt, setStartedAt] = useState<number>()
  const [now, setNow] = useState(() => Date.now())
  const ended = useRef(false)
  // « Démarrer » devient « C'est fait » à la même place : le second toucher d'un double toucher ne doit pas finir le mouvement.
  const [starting, guardStart] = useInFlight(TAP_GUARD_MS)
  const latestOnDone = useRef(onDone)
  useEffect(() => {
    latestOnDone.current = onDone
  })
  const end = startedAt === undefined ? undefined : startedAt + move.seconds * 1000
  const running = end !== undefined && now < end
  useWakeLock(running)

  useEffect(() => {
    if (end === undefined) return
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t < end || ended.current) return
      ended.current = true
      clearInterval(id)
      if (t - end <= LIVE_MS && document.visibilityState === 'visible') beep()
      latestOnDone.current('fait')
    }
    const id = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [end])

  const start = () =>
    guardStart(() => {
      primeSound()
      const t = Date.now()
      setStartedAt(t)
      setNow(t)
    })
  const finish = (status: 'fait' | 'passe') => {
    if (!starting) onDone(status)
  }
  const left = end === undefined ? move.seconds : Math.max(0, Math.ceil((end - now) / 1000))

  return (
    <section className="card exercise-card move-card" aria-label={`${label} : ${move.name}`}>
      <h2 className="exercise-title">{move.name}</h2>
      {move.images.length > 0 && (
        <div className="move-images">
          {move.images.map((path) => (
            <img key={path} src={import.meta.env.BASE_URL + path} alt="" loading="lazy" />
          ))}
        </div>
      )}
      <a className="small demo-link" href={`#${ROUTES.exercises}?exercice=${encodeURIComponent(move.exerciseId)}&retour=${encodeURIComponent(ROUTES.workout)}`}>
        Voir la démonstration
      </a>
      <p className="move-time" role="timer" aria-label={`${formatSeconds(left)} restantes`}>
        {clock(left)}
      </p>
      {/* Mêmes places avant et pendant le compte : rien ne saute sous le doigt. */}
      <div className="row move-actions" inert={starting}>
        {startedAt === undefined ? (
          <button type="button" className="primary" onClick={start}>Démarrer</button>
        ) : (
          <button type="button" className="primary" onClick={() => finish('fait')}>C’est fait</button>
        )}
        <button type="button" onClick={() => finish('passe')}>Passer</button>
      </div>
    </section>
  )
}
