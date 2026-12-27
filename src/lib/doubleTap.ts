import { TAP_GUARD_MS } from './useInFlight'

/** Un doigt qui touche deux fois ne retombe pas au pixel près. */
const SLOP_PX = 30

/** Ce qu'un toucher actionne ; toucher le texte d'une case, c'est toucher la case. `data-date` : un carré de l'année du défi. */
function controlAt(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null
  const label = target.closest('label')
  return label?.control ?? target.closest('button, a, input, select, textarea, [data-date]')
}

/** Ce que le bouton annonce ; vide pour un champ. */
const nameOf = (control: Element) => control.getAttribute('aria-label') ?? control.textContent?.trim() ?? ''

/**
 * Le second toucher d'un double toucher, quand l'écran a bougé entre les deux, tombe sur ce qui vient d'arriver sous le
 * doigt : un autre complément à cocher, « Valider » de la séance qui s'ouvre… On l'ignore. Toucher vite et plusieurs
 * fois le même bouton (« + 25 cl », ou « ‹ Retour » d'écran en écran) compte toujours. Au doigt seulement : la souris et
 * le clavier passent toujours. Renvoie de quoi arrêter.
 */
export function ignoreStrayDoubleTaps(doc: Document): () => void {
  let last: { control: Element | null; name: string; x: number; y: number; at: number } | undefined
  let byTouch = false
  const onDown = (e: PointerEvent) => {
    byTouch = e.pointerType === 'touch'
  }
  const onClick = (e: MouseEvent) => {
    if (!byTouch || e.detail === 0) return // detail 0 : clavier, ou clic relayé par le navigateur
    const control = controlAt(e.target)
    const name = control ? nameOf(control) : ''
    const stray =
      last?.control && control && control !== last.control && !(name && name === last.name) &&
      e.timeStamp - last.at < TAP_GUARD_MS && Math.hypot(e.clientX - last.x, e.clientY - last.y) < SLOP_PX
    if (stray) {
      e.preventDefault()
      e.stopImmediatePropagation()
    } else last = { control, name, x: e.clientX, y: e.clientY, at: e.timeStamp }
  }
  doc.addEventListener('pointerdown', onDown, true)
  doc.addEventListener('click', onClick, true)
  return () => {
    doc.removeEventListener('pointerdown', onDown, true)
    doc.removeEventListener('click', onClick, true)
  }
}
