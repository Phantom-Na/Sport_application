import { useRef, useState } from 'react'
import { ROUTES } from '../app/router'
import { TAP_GUARD_MS } from '../lib/useInFlight'
import { BallIcon, BikeIcon, RunnerIcon, SwimmerIcon } from '../workout/sportIcons'

const SPORTS = [
  { name: 'Course à pied', theme: 'run-theme', form: ROUTES.runForm, Icon: RunnerIcon },
  { name: 'Vélo', theme: 'bike-theme', form: ROUTES.rideForm, Icon: BikeIcon },
  { name: 'Natation', theme: 'swim-theme', form: ROUTES.swimForm, Icon: SwimmerIcon },
  { name: 'Football', theme: 'foot-theme', form: ROUTES.footballForm, Icon: BallIcon },
]

/** « + Noter un sport » et sa feuille « Quel sport ? ». `noteHref` : l'adresse d'un formulaire pour le jour affiché. */
export function SportPicker({ noteHref }: { noteHref: (form: string) => string }) {
  const sheet = useRef<HTMLDialogElement>(null)
  const [fresh, setFresh] = useState(false)
  const open = () => {
    sheet.current?.showModal()
    // Le second toucher d'un double toucher ne choisit pas le sport qui vient d'apparaître sous le doigt.
    setFresh(true)
    setTimeout(() => setFresh(false), TAP_GUARD_MS)
  }
  const close = () => sheet.current?.close()
  return (
    <div className="add-row">
      <button type="button" className="ghost-button" onClick={open}>+ Noter un sport</button>
      {/* Toucher à côté, c'est toucher la feuille en dehors de son contenu. */}
      <dialog ref={sheet} className={fresh ? 'sport-picker fresh' : 'sport-picker'} aria-labelledby="sport-picker-title" onClick={(e) => e.target === e.currentTarget && close()}>
        <div>
          <h2 id="sport-picker-title">Quel sport ?</h2>
          {SPORTS.map(({ name, theme, form, Icon }) => (
            <a key={name} className={`pick-sport ${theme}`} href={noteHref(form)}>
              <Icon size={26} />
              {name}
              <span className="hub-chevron" aria-hidden="true">›</span>
            </a>
          ))}
          <button type="button" className="wide" onClick={close}>Annuler</button>
        </div>
      </dialog>
    </div>
  )
}
