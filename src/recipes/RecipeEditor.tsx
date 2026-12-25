import { useState } from 'react'
import type { CustomFood, FoodRef, Nutrients, RecipeData, SavedMealItem } from '../db/types'
import { AddFoodFlow } from '../foods/AddFoodFlow'
import { fmtInt } from '../journal/format'
import { parseDecimal } from '../lib/parseDecimal'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import { scaleNutrients } from '../nutrition/nutrients'
import { GRAMS_MAX, RECIPE_NAME_MAX, SERVINGS_MAX, missingValues, partGrams, rawGrams, recipePer100 } from './recipeMath'
import { deleteRecipe, saveRecipe } from './recipesRepo'

const MACRO_NAMES = { protein: 'protéines', carbs: 'glucides', fat: 'lipides' } as const
const WEIGHT_ERROR = `Entre un poids entre 1 et ${fmtInt(GRAMS_MAX)} g.`
const PARTS_ERROR = `Entre un nombre entier de parts entre 1 et ${SERVINGS_MAX}.`
const PART_TOO_SMALL = 'Une part ferait moins de 1 g : vérifie le poids une fois cuit, en grammes.'

const toText = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','))
const val = (n: number | null) => (n === null ? '?' : fmtInt(n))

/** Grammes saisis : un nombre entre 1 et 20 000, sinon `null`. */
function readGrams(text: string): number | null {
  const n = parseDecimal(text)
  return n !== null && n >= 1 && n <= GRAMS_MAX ? n : null
}

/** Champ facultatif : vide → `undefined` ; sinon le nombre lu, ou `null` s'il est hors limites. */
function optional(text: string, read: (t: string) => number | null): number | undefined | null {
  return text.trim() === '' ? undefined : read(text)
}

function readServings(text: string): number | null {
  const n = parseDecimal(text)
  return n !== null && Number.isInteger(n) && n <= SERVINGS_MAX ? n : null
}

interface DraftItem {
  /** Suit la ligne : en retirer une ne fait pas passer la suivante pour elle (double toucher sur ✕). */
  key: string
  item: SavedMealItem
  text: string
}

function Summary({ per100, part }: { per100: Nutrients; part: number | null }) {
  const perPart = part === null ? null : scaleNutrients(per100, part)
  return (
    <div className="card recipe-summary" aria-live="polite">
      <p>
        {`Pour 100 g : ${val(per100.kcal)} kcal · ${val(per100.protein)} g prot. · ${val(per100.carbs)} g gluc. · ${val(per100.fat)} g lip.`}
        {per100.fiber != null && ` · ${fmtInt(per100.fiber)} g fibres`}
      </p>
      {perPart && part !== null && <p>{`Par part (${fmtInt(part)} g) : ${val(perPart.kcal)} kcal · ${val(perPart.protein)} g prot.`}</p>}
    </div>
  )
}

const toDraft = (item: SavedMealItem): DraftItem => ({ key: crypto.randomUUID(), item, text: toText(item.grams) })

/** Formulaire d'une recette, à la place de la page. Les ingrédients restent un brouillon jusqu'à « Enregistrer ». */
export function RecipeEditor({ recipe, onDone }: { recipe: CustomFood | 'new'; onDone: () => void }) {
  const initial = recipe === 'new' ? undefined : recipe
  // Identifiant fixé dès l'ouverture : un second « Enregistrer » réécrit la même recette au lieu d'en créer une autre.
  const [id] = useState(() => initial?.id ?? crypto.randomUUID())
  const [name, setName] = useState(initial?.name ?? '')
  const [items, setItems] = useState<DraftItem[]>(() => (initial?.recipe?.items ?? []).map(toDraft))
  const [cooked, setCooked] = useState(toText(initial?.recipe?.cookedGrams))
  const [servings, setServings] = useState(toText(initial?.recipe?.servings))
  const [adding, setAdding] = useState(false)
  const [busy, run] = useInFlight()
  // Deux ingrédients du même nom : le second toucher d'un double toucher retirerait l'autre.
  const [, runRemove] = useInFlight(TAP_GUARD_MS)

  const grams = items.map((d) => readGrams(d.text))
  const gramsOk = grams.every((g) => g !== null)
  const cookedValue = optional(cooked, readGrams)
  const servingsValue = optional(servings, readServings)
  const draftItems: SavedMealItem[] = items.map((d, i) => ({ ...d.item, grams: grams[i] ?? 0 }))

  const data: RecipeData = { items: draftItems }
  if (cookedValue != null) data.cookedGrams = cookedValue
  if (servingsValue != null) data.servings = servingsValue
  const showSummary = items.length > 0 && gramsOk && cookedValue !== null
  const partTooSmall = showSummary && servingsValue != null && partGrams(data) === null
  const valid = name.trim() !== '' && showSummary && servingsValue !== null && !partTooSmall
  const missing = missingValues(draftItems)
  const ref: FoodRef = `custom:${id}`

  const setText = (key: string, text: string) => setItems((list) => list.map((d) => (d.key === key ? { ...d, text } : d)))
  const onSave = () =>
    run(async () => {
      if (!valid) return
      await saveRecipe({ id, name, recipe: data })
      onDone()
    })
  const onDelete = () =>
    run(async () => {
      if (!initial || !window.confirm(`Supprimer « ${initial.name} » ? Tes repas déjà notés ne changent pas.`)) return
      await deleteRecipe(initial.id)
      onDone()
    })

  return (
    <main className="page">
      <h1>{initial ? 'Modifier la recette' : 'Nouvelle recette'}</h1>
      <label htmlFor="recipe-name">Nom</label>
      <input id="recipe-name" maxLength={RECIPE_NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} />

      <h2>Ingrédients</h2>
      {items.length === 0 ? (
        <p className="muted">Aucun ingrédient pour l'instant.</p>
      ) : (
        <ul className="list">
          {items.map((d) => (
            <li key={d.key}>
              <span className="entry-name">{d.item.foodName}</span>
              <input
                aria-label={`Grammes de ${d.item.foodName}`}
                inputMode="decimal"
                style={{ width: 80, flex: 'none' }}
                value={d.text}
                onChange={(e) => setText(d.key, e.target.value)}
              />
              <span className="muted small">g</span>
              <button
                className="icon danger"
                aria-label={`Retirer ${d.item.foodName}`}
                onClick={() => runRemove(() => setItems((list) => list.filter((o) => o.key !== d.key)))}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {!gramsOk && <p className="field-error">{WEIGHT_ERROR}</p>}
      <button style={{ marginTop: 8 }} onClick={() => setAdding(true)}>
        + Ingrédient
      </button>

      <label htmlFor="recipe-cooked">Poids une fois cuit (g, facultatif)</label>
      <input id="recipe-cooked" inputMode="decimal" value={cooked} onChange={(e) => setCooked(e.target.value)} />
      {cookedValue === null && <p className="field-error">{WEIGHT_ERROR}</p>}
      <p className="muted small">{`Pèse le plat fini. Sans poids, on prend celui des ingrédients (${fmtInt(rawGrams(draftItems))} g).`}</p>

      <label htmlFor="recipe-servings">Nombre de parts (facultatif)</label>
      <input id="recipe-servings" inputMode="numeric" value={servings} onChange={(e) => setServings(e.target.value)} />
      {servingsValue === null && <p className="field-error">{PARTS_ERROR}</p>}
      {partTooSmall && <p className="field-error">{PART_TOO_SMALL}</p>}

      {showSummary && <Summary per100={recipePer100(data)} part={partGrams(data)} />}
      {missing.length > 0 && (
        <p className="muted small">
          {`Valeurs incomplètes, comptées 0 : ${missing.map((m) => `« ${m.foodName} » (${m.keys.map((k) => MACRO_NAMES[k]).join(', ')})`).join(', ')}.`}
        </p>
      )}

      <div className="row form-actions">
        <button onClick={onDone}>Annuler</button>
        <button className="primary" disabled={!valid || busy} onClick={onSave}>
          Enregistrer
        </button>
      </div>
      {initial && (
        <button className="danger delete-wide" disabled={busy} onClick={onDelete}>
          Supprimer la recette
        </button>
      )}
      {adding && (
        <AddFoodFlow
          exclude={ref}
          onAdd={async (food, g) => {
            const item: SavedMealItem = { foodRef: food.ref, foodName: food.name, grams: g, per100: { ...food.per100 } }
            setItems((list) => [...list, toDraft(item)])
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </main>
  )
}
