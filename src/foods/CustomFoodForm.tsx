import { useEffect, useState, type ReactNode } from 'react'
import type { CustomFood, FoodRef } from '../db/types'
import { parseDecimal } from '../lib/parseDecimal'
import { useInFlight } from '../lib/useInFlight'
import { addPortion, saveCustomFood, type CustomPer100 } from './foodsRepo'

type Key = 'kcal' | 'protein' | 'carbs' | 'fat'
const FIELDS: { key: Key; label: string }[] = [
  { key: 'kcal', label: 'Calories (kcal / 100 g)' },
  { key: 'protein', label: 'Protéines (g / 100 g)' },
  { key: 'carbs', label: 'Glucides (g / 100 g)' },
  { key: 'fat', label: 'Lipides (g / 100 g)' },
]

type OptKey = 'fiber' | 'sugars' | 'salt'
const OPTIONAL_FIELDS: { key: OptKey; label: string }[] = [
  { key: 'fiber', label: 'Fibres (g / 100 g, facultatif)' },
  { key: 'sugars', label: 'Sucres (g / 100 g, facultatif)' },
  { key: 'salt', label: 'Sel (g / 100 g, facultatif)' },
]
const ALL_FIELDS = [...FIELDS, ...OPTIONAL_FIELDS]

const toText = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))
/** Champ facultatif : vide → `null` (permis) ; illisible → `undefined` (refusé). */
const parseOptional = (text: string) => (text.trim() === '' ? null : (parseDecimal(text, { allowZero: true }) ?? undefined))

export interface SavedCustomFood {
  ref: FoodRef
  name: string
  per100: CustomPer100
}

/** Valeurs proposées (produit scanné) : elles remplissent seulement les champs encore vides. */
export interface FoodPrefill {
  name: string
  per100: Record<Key, number | null> & Partial<Record<OptKey, number | null>>
}

export function CustomFoodForm({
  initial,
  initialName = '',
  barcode,
  prefill,
  portionGrams,
  header,
  footer,
  onSaved,
  onCancel,
}: {
  initial?: CustomFood
  initialName?: string
  /** Code-barres donné à l'aliment enregistré. */
  barcode?: string
  /** À chaque nouvel objet, remplit les champs vides ; les champs encore vides portent « à compléter ». */
  prefill?: FoodPrefill
  /** Portion proposée (case cochée), créée sous le nom « 1 portion ». */
  portionGrams?: number | null
  header?: ReactNode
  footer?: ReactNode
  onSaved: (food: SavedCustomFood) => void
  onCancel?: () => void
}) {
  const [name, setName] = useState(initial?.name ?? (prefill?.name || initialName))
  const [values, setValues] = useState<Record<Key | OptKey, string>>(() => {
    const from = initial?.per100 ?? prefill?.per100
    return Object.fromEntries(ALL_FIELDS.map(({ key }) => [key, toText(from?.[key])])) as Record<Key | OptKey, string>
  })
  const [withPortion, setWithPortion] = useState(true)
  const [busy, run] = useInFlight()

  useEffect(() => {
    if (!prefill) return
    setName((n) => (n.trim() ? n : prefill.name))
    setValues((v) => {
      const next = { ...v }
      for (const { key } of ALL_FIELDS) if (!v[key].trim()) next[key] = toText(prefill.per100[key])
      return next
    })
  }, [prefill])

  const parsed = Object.fromEntries(FIELDS.map(({ key }) => [key, parseDecimal(values[key], { allowZero: true })])) as Record<Key, number | null>
  const optional = Object.fromEntries(OPTIONAL_FIELDS.map(({ key }) => [key, parseOptional(values[key])])) as Record<OptKey, number | null | undefined>
  const valid = name.trim() !== '' && FIELDS.every(({ key }) => parsed[key] !== null) && OPTIONAL_FIELDS.every(({ key }) => optional[key] !== undefined)
  const todo = (text: string) => (prefill && !text.trim() ? <span className="todo"> · à compléter</span> : null)

  const onSave = async () => {
    if (!valid) return
    const per100: CustomPer100 = { kcal: parsed.kcal!, protein: parsed.protein!, carbs: parsed.carbs!, fat: parsed.fat! }
    for (const { key } of OPTIONAL_FIELDS) if (optional[key] != null) per100[key] = optional[key]
    const ref = await saveCustomFood({ id: initial?.id, name, per100, barcode })
    if (portionGrams && withPortion) await addPortion(ref, '1 portion', portionGrams)
    onSaved({ ref, name: name.trim(), per100 })
  }

  return (
    <div className="custom-food-form">
      {header}
      {!prefill && <p className="muted">Recopie les valeurs pour 100 g indiquées sur l'étiquette.</p>}
      <label htmlFor="cf-name">
        Nom
        {todo(name)}
      </label>
      <input id="cf-name" value={name} onChange={(e) => setName(e.target.value)} />
      {FIELDS.map(({ key, label }) => (
        <div key={key}>
          <label htmlFor={`cf-${key}`}>
            {label}
            {todo(values[key])}
          </label>
          <input id={`cf-${key}`} inputMode="decimal" value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
        </div>
      ))}
      {OPTIONAL_FIELDS.map(({ key, label }) => (
        <div key={key}>
          <label htmlFor={`cf-${key}`}>{label}</label>
          <input id={`cf-${key}`} inputMode="decimal" value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
        </div>
      ))}
      {portionGrams ? (
        <label className="check-row">
          <input type="checkbox" checked={withPortion} onChange={(e) => setWithPortion(e.target.checked)} />
          {`Ajouter aussi la portion de ${portionGrams.toLocaleString('fr-FR')} g`}
        </label>
      ) : null}
      <div className="row" style={{ marginTop: 16 }}>
        {onCancel && <button onClick={onCancel}>Annuler</button>}
        <button className="primary" disabled={!valid || busy} onClick={() => run(onSave)}>
          Enregistrer l'aliment
        </button>
      </div>
      {footer}
    </div>
  )
}
