import { REST_MAX, REST_STEP, formatRest } from './rest'

/** − durée + par pas de 15 s, de « Aucun » à 5 min ; `less` et `more` nomment les boutons. */
export function RestStepper({ value, less, more, onChange }: { value: number; less: string; more: string; onChange: (seconds: number) => void }) {
  return (
    <span className="sets-stepper">
      <button type="button" aria-label={less} disabled={value <= 0} onClick={() => onChange(value - REST_STEP)}>−</button>
      <span className="sets-count rest-count">
        <strong>{formatRest(value)}</strong>
      </span>
      <button type="button" aria-label={more} disabled={value >= REST_MAX} onClick={() => onChange(value + REST_STEP)}>+</button>
    </span>
  )
}
