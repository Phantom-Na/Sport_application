import { useId, useState } from 'react'
import type { LogMode } from '../db/types'
import type { SetValues } from './prefill'

export type Field = 'weight' | 'reps' | 'seconds'
/** Valeurs telles que tapées (« 62,5 »), une par champ du mode. */
export type RawSet = Partial<Record<Field, string>>

interface FieldSpec {
  label: string
  unit: string
  step: number
  min: number
  max: number
  decimals: number
  error: string
}
export const FIELD_SPECS: Record<Field, FieldSpec> = {
  weight: { label: 'Poids', unit: 'kg', step: 2.5, min: 0, max: 500, decimals: 2, error: 'Poids de 0 à 500 kg, 2 décimales au plus' },
  reps: { label: 'Répétitions', unit: 'rép.', step: 1, min: 1, max: 100, decimals: 0, error: 'De 1 à 100 répétitions' },
  seconds: { label: 'Durée', unit: 's', step: 5, min: 5, max: 3600, decimals: 0, error: 'Durée de 5 à 3 600 secondes' },
}
export const MODE_FIELDS: Record<LogMode, Field[]> = { poids: ['weight', 'reps'], reps: ['reps'], duree: ['seconds'] }

/** 62.5 → « 62,5 » */
export const formatNumber = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2, useGrouping: false })

/** Nombre tapé, s'il est dans les bornes du champ et sans trop de décimales. */
export function parseField(field: Field, raw: string | undefined): number | undefined {
  const spec = FIELD_SPECS[field]
  const text = (raw ?? '').trim().replace(',', '.')
  // « 22, » (virgule finale, nombre en cours de frappe) vaut 22.
  if (!/^\d+(\.\d*)?$/.test(text) || (text.split('.')[1]?.length ?? 0) > spec.decimals) return undefined
  const n = Number(text)
  return n >= spec.min && n <= spec.max ? n : undefined
}

export function toRaw(values: SetValues): RawSet {
  const raw: RawSet = {}
  for (const f of ['weight', 'reps', 'seconds'] as Field[]) if (values[f] !== undefined) raw[f] = formatNumber(values[f])
  return raw
}

/** Valeurs de la série, ou `undefined` si un champ est invalide. */
export function fromRaw(mode: LogMode, raw: RawSet): SetValues | undefined {
  const values: SetValues = {}
  for (const f of MODE_FIELDS[mode]) {
    const n = parseField(f, raw[f])
    if (n === undefined) return undefined
    values[f] = n
  }
  return values
}

function Stepper({ field, value, errorId, showError, onChange, onFocus, onBlur }: {
  field: Field
  value: string
  errorId: string
  showError: boolean
  onChange: (v: string) => void
  onFocus: () => void
  onBlur: () => void
}) {
  const spec = FIELD_SPECS[field]
  const n = parseField(field, value)
  const bump = (dir: 1 | -1) => {
    const base = n ?? spec.min
    const next = Math.min(spec.max, Math.max(spec.min, Math.round((base + dir * spec.step) * 100) / 100))
    onChange(formatNumber(next))
  }
  return (
    <div className={`stepper${showError ? ' invalid' : ''}`}>
      <button type="button" aria-label={`${spec.label} : moins`} onClick={() => bump(-1)}>−</button>
      <span className="stepper-value">
        <input
          inputMode={spec.decimals > 0 ? 'decimal' : 'numeric'}
          aria-label={spec.label}
          aria-invalid={showError}
          aria-describedby={showError ? errorId : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={(e) => {
            e.target.select()
            onFocus()
          }}
          onBlur={onBlur}
        />
        <span className="muted small">{spec.unit}</span>
      </span>
      <button type="button" aria-label={`${spec.label} : plus`} onClick={() => bump(1)}>+</button>
    </div>
  )
}

/** Saisie d'une série : − / + et nombre tapable (virgule acceptée), selon le mode de l'exercice. */
export function SetInput({ mode, raw, onChange }: { mode: LogMode; raw: RawSet; onChange: (raw: RawSet) => void }) {
  const id = useId()
  const fields = MODE_FIELDS[mode]
  // Pendant la frappe, un champ vide ou un nombre trop petit peut encore devenir bon (« 4 » avant « 45 s ») : son
  // erreur attend que le champ soit quitté. Le reste (lettres, trop grand, trop de décimales) se signale tout de suite.
  const [typing, setTyping] = useState<Field>()
  const pending = (f: Field) => {
    const text = (raw[f] ?? '').trim()
    return text === '' || (/^\d+$/.test(text) && Number(text) < FIELD_SPECS[f].min)
  }
  const errors = fields.filter((f) => parseField(f, raw[f]) === undefined && !(f === typing && pending(f)))
  return (
    <div className="set-input">
      <div className="set-steppers">
        {fields.map((f) => (
          <Stepper
            key={f}
            field={f}
            value={raw[f] ?? ''}
            errorId={`${id}-${f}`}
            showError={errors.includes(f)}
            onChange={(v) => onChange({ ...raw, [f]: v })}
            onFocus={() => setTyping(f)}
            onBlur={() => setTyping(undefined)}
          />
        ))}
      </div>
      {errors.map((f) => (
        <p key={f} id={`${id}-${f}`} className="field-error" role="alert">
          {FIELD_SPECS[f].error}
        </p>
      ))}
    </div>
  )
}
