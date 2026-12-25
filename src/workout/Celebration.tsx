import { useState, type ReactNode } from 'react'

interface CelebrationProps {
  title: string
  picture: ReactNode
  name: string
  place: string
  text: string
  next: string
  /** Tout ce qui est déjà atteint, en petit. */
  row: ReactNode
  onClose: () => void
}

/** La fête déjà vue, et de quoi la fermer : retenu avec la page, pour ne pas la rejouer en revenant en arrière. */
export function useCelebrated(): [boolean, () => void] {
  const [seen, setSeen] = useState(() => history.state?.celebrated === true)
  const close = () => {
    history.replaceState({ ...history.state, celebrated: true }, '')
    setSeen(true)
  }
  return [seen, close]
}

/** Fête en plein écran, par-dessus le bilan : un échelon ou un sommet atteint. */
export function Celebration({ title, picture, name, place, text, next, row, onClose }: CelebrationProps) {
  return (
    <div className="new-rank" role="dialog" aria-modal="true" aria-labelledby="new-rank-title">
      <p className="label" id="new-rank-title">{title}</p>
      <div className="new-rank-planet">{picture}</div>
      <p className="new-rank-name">{name}</p>
      <p className="muted">{place}</p>
      <p className="new-rank-text">
        {text}
        <br />
        <span className="muted">{next}</span>
      </p>
      <div className="new-rank-row" aria-hidden="true">{row}</div>
      <button type="button" className="primary wide" autoFocus onClick={onClose}>Continuer</button>
    </div>
  )
}
