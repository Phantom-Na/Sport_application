import { useEffect, useRef, useState, type FormEvent } from 'react'
import { normalizeBarcode, parseTypedBarcode, type BarcodeFormat } from './barcode'
import { createDetector, type CodeDetector } from './detector'

const FORMATS: readonly string[] = ['ean_13', 'ean_8', 'upc_a', 'upc_e']
const CONSTRAINTS: MediaStreamConstraints = {
  video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  audio: false,
}
/** Une image lue toutes les 200 ms : assez vif pour paraître immédiat, sans chauffer le téléphone. */
const SCAN_EVERY_MS = 200

type Status = 'opening' | 'live' | 'denied' | 'unavailable' | 'manual'

/**
 * Écran « Scanner un code-barres » : caméra arrière, lecture continue, saisie du numéro en secours.
 * La caméra s'éteint dès qu'on quitte l'écran (code lu, Retour, Taper le numéro, fermeture, arrière-plan).
 * Export par défaut : chargé à part (lazy), à la première ouverture.
 */
export default function Scanner({ onCode, onBack }: { onCode: (code: string) => void; onBack: () => void }) {
  const [status, setStatus] = useState<Status>('opening')
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const timer = useRef<number | undefined>(undefined)
  /** Numéro de la session caméra : tout ce qui arrive d'une session close (flux, lecture) est jeté. */
  const session = useRef(0)
  /** Caméra voulue : on la rallume au retour au premier plan. */
  const wanted = useRef(true)
  const onCodeRef = useRef(onCode)
  useEffect(() => {
    onCodeRef.current = onCode
  }, [onCode])

  const camera = useRef({
    stop() {
      session.current++
      window.clearTimeout(timer.current)
      stream.current?.getTracks().forEach((t) => t.stop())
      stream.current = null
      if (video.current) video.current.srcObject = null
    },
    async start() {
      camera.current.stop()
      const id = session.current
      const alive = () => id === session.current
      wanted.current = true
      setStatus('opening')
      if (!navigator.mediaDevices?.getUserMedia) {
        wanted.current = false
        setStatus('unavailable')
        return
      }
      let s: MediaStream
      try {
        s = await navigator.mediaDevices.getUserMedia(CONSTRAINTS)
      } catch (e) {
        if (!alive()) return
        const name = e instanceof Error || e instanceof DOMException ? e.name : ''
        wanted.current = false
        setStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable')
        return
      }
      if (!alive()) {
        s.getTracks().forEach((t) => t.stop())
        return
      }
      stream.current = s
      if (video.current) {
        video.current.srcObject = s
        video.current.play().catch(() => {})
      }
      setStatus('live')
      let detector: CodeDetector
      try {
        detector = await createDetector()
      } catch {
        if (!alive()) return
        camera.current.stop()
        wanted.current = false
        setStatus('unavailable')
        return
      }
      const tick = async () => {
        if (!alive()) return
        const v = video.current
        if (v && v.readyState >= 2) {
          try {
            const found = await detector.detect(v)
            if (!alive()) return
            for (const f of found) {
              const code = FORMATS.includes(f.format) ? normalizeBarcode(f.rawValue, f.format as BarcodeFormat) : null
              if (code) {
                camera.current.stop()
                wanted.current = false
                onCodeRef.current(code)
                return
              }
            }
          } catch {
            // Image pas encore prête : on relira la suivante.
          }
        }
        if (alive()) timer.current = window.setTimeout(tick, SCAN_EVERY_MS)
      }
      timer.current = window.setTimeout(tick, SCAN_EVERY_MS)
    },
  })

  useEffect(() => {
    const cam = camera.current
    void cam.start()
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') cam.stop()
      else if (wanted.current) void cam.start()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      cam.stop()
    }
  }, [])

  const leave = (then: () => void) => {
    camera.current.stop()
    wanted.current = false
    then()
  }

  const live = status === 'opening' || status === 'live'
  return (
    <div className="scanner">
      <h2>Scanner un code-barres</h2>
      {live ? (
        <>
          <div className="scan-view">
            <video ref={video} playsInline muted autoPlay />
            <div className="scan-frame" aria-hidden="true" />
          </div>
          <p className="muted scan-hint" role="status">
            {status === 'opening' ? 'Ouverture de la caméra…' : 'Vise le code-barres, à une vingtaine de centimètres.'}
          </p>
          <div className="scan-actions">
            <button onClick={() => leave(() => setStatus('manual'))}>Taper le numéro</button>
            <button onClick={() => leave(onBack)}>Retour</button>
          </div>
        </>
      ) : (
        <>
          {status === 'denied' && (
            <p className="banner">
              L'appli n'a pas accès à la caméra. Tape le numéro écrit sous le code-barres, ou autorise la caméra pour cette appli puis
              réessaie.
            </p>
          )}
          {status === 'unavailable' && <p className="banner">Caméra indisponible. Tape le numéro écrit sous le code-barres.</p>}
          <NumberEntry onCode={onCode} autoFocus={status === 'manual'} />
          <div className="scan-actions">
            {status === 'denied' && <button onClick={() => void camera.current.start()}>Réessayer la caméra</button>}
            <button onClick={onBack}>Retour</button>
          </div>
        </>
      )}
    </div>
  )
}

function NumberEntry({ onCode, autoFocus }: { onCode: (code: string) => void; autoFocus: boolean }) {
  const [text, setText] = useState('')
  const [invalid, setInvalid] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const code = parseTypedBarcode(text)
    if (code) onCode(code)
    else setInvalid(true)
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor="scan-number">Numéro du code-barres</label>
      <input
        id="scan-number"
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
        value={text}
        aria-invalid={invalid}
        onChange={(e) => {
          setText(e.target.value)
          setInvalid(false)
        }}
      />
      {invalid && (
        <p className="field-error" role="alert">
          Ce numéro n'est pas valide : vérifie les chiffres sous le code-barres.
        </p>
      )}
      <div className="scan-actions">
        <button className="primary" type="submit">
          Chercher
        </button>
      </div>
    </form>
  )
}
