import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { FoodRef, Portion } from '../db/types'
import { parseDecimal } from '../lib/parseDecimal'
import { useInFlight } from '../lib/useInFlight'
import { scaleNutrients } from '../nutrition/nutrients'
import { LoadErrorBoundary } from '../app/LoadErrorBoundary'
import { lookupProduct, type LookupResult } from '../scan/openFoodFacts'
import { ScannedFoodStep } from '../scan/ScannedFoodStep'
import { CustomFoodForm } from './CustomFoodForm'
import {
  addPortion,
  customToFood,
  findCustomFoodByBarcode,
  listCustomFoods,
  listFavorites,
  listPortions,
  loadCiqual,
  recentFoodRefs,
  rowToFood,
  toggleFavorite,
} from './foodsRepo'
import { searchFoods } from './search'
import type { Food } from './types'

const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR')

// Caméra et lecture des codes-barres (≈ 1 Mo avec le .wasm) : chargées à la première ouverture du scanner.
const Scanner = lazy(() => import('../scan/Scanner'))

const BARCODE_ICON = (
  <svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true">
    <g fill="currentColor">
      <rect x="0" y="0" width="2" height="18" />
      <rect x="4" y="0" width="1" height="18" />
      <rect x="7" y="0" width="3" height="18" />
      <rect x="12" y="0" width="1" height="18" />
      <rect x="15" y="0" width="2" height="18" />
      <rect x="19" y="0" width="1" height="18" />
      <rect x="21" y="0" width="1" height="18" />
    </g>
  </svg>
)

function FoodRow({ food, favorite, onPick }: { food: Food; favorite: boolean; onPick: (f: Food) => void }) {
  return (
    <li>
      <button className="food-pick" onClick={() => onPick(food)}>
        <span className="entry-name">{food.name}</span>
        {food.source === 'custom' && <span className="tag">perso</span>}
        <span className="muted small">{fmt(food.per100.kcal)} kcal / 100 g</span>
      </button>
      <button
        className="icon star"
        aria-label={favorite ? `Retirer ${food.name} des favoris` : `Ajouter ${food.name} aux favoris`}
        aria-pressed={favorite}
        onClick={() => toggleFavorite(food.ref)}
      >
        {favorite ? '★' : '☆'}
      </button>
    </li>
  )
}

function QuantityStep({ food, onBack, onAdd }: { food: Food; onBack: () => void; onAdd: (grams: number) => Promise<void> }) {
  const portions = useLiveQuery(() => listPortions(food.ref), [food.ref]) ?? []
  const [portion, setPortion] = useState<Portion | null>(null)
  const [text, setText] = useState('')
  const [busy, run] = useInFlight()
  // Changer de mode (grammes ↔ portion) vide la quantité : « 30 » g ne doit pas devenir 30 portions.
  const choose = (p: Portion | null) => {
    if ((p?.id ?? null) === (portion?.id ?? null)) return
    setPortion(p)
    setText('')
  }
  const [creating, setCreating] = useState(false)
  const [pName, setPName] = useState('')
  const [pGrams, setPGrams] = useState('')
  const n = parseDecimal(text)
  const grams = n === null ? null : portion ? Math.round(n * portion.grams * 10) / 10 : n
  const preview = grams === null ? null : scaleNutrients(food.per100, grams)
  const pGramsValue = parseDecimal(pGrams)

  return (
    <div>
      <h2>{food.name}</h2>
      <p className="muted small">
        {fmt(food.per100.kcal)} kcal / 100 g
        {food.per100.protein !== null && ` · ${fmt(food.per100.protein)} g prot.`}
        {food.per100.fiber != null && ` · ${fmt(food.per100.fiber)} g fibres`}
      </p>
      <div className="chips">
        <button className={portion ? 'chip' : 'chip active'} aria-pressed={!portion} onClick={() => choose(null)}>
          Grammes
        </button>
        {portions.map((p) => (
          <button key={p.id} className={portion?.id === p.id ? 'chip active' : 'chip'} aria-pressed={portion?.id === p.id} onClick={() => choose(p)}>
            {`${p.name} (${p.grams.toLocaleString('fr-FR')} g)`}
          </button>
        ))}
      </div>
      <label htmlFor="qty">{portion ? 'Nombre de portions' : 'Quantité (g)'}</label>
      <input id="qty" inputMode="decimal" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={portion ? '1' : '100'} />
      {preview && grams !== null && (
        <p className="muted">
          {portion && `${grams.toLocaleString('fr-FR')} g · `}≈ {fmt(preview.kcal)} kcal
          {preview.protein !== null && ` · ${fmt(preview.protein)} g prot.`}
          {preview.fiber != null && ` · ${fmt(preview.fiber)} g fibres`}
        </p>
      )}
      {creating ? (
        <div className="card">
          <div className="row">
            <div style={{ flex: 2 }}>
              <label htmlFor="portion-name">Nom de la portion</label>
              <input id="portion-name" value={pName} onChange={(e) => setPName(e.target.value)} placeholder="1 dose" />
            </div>
            <div>
              <label htmlFor="portion-grams">Grammes</label>
              <input id="portion-grams" inputMode="decimal" value={pGrams} onChange={(e) => setPGrams(e.target.value)} />
            </div>
          </div>
          <button
            style={{ marginTop: 8 }}
            disabled={!pName.trim() || pGramsValue === null}
            onClick={async () => {
              if (pGramsValue === null) return
              await addPortion(food.ref, pName, pGramsValue)
              setCreating(false)
              setPName('')
              setPGrams('')
            }}
          >
            Enregistrer la portion
          </button>
        </div>
      ) : (
        <button className="link-button" onClick={() => setCreating(true)}>
          + Créer une portion
        </button>
      )}
      <div className="row" style={{ marginTop: 16 }}>
        <button onClick={onBack}>Retour</button>
        <button className="primary" disabled={grams === null || busy} onClick={() => grams !== null && run(() => onAdd(grams))}>
          Ajouter
        </button>
      </div>
    </div>
  )
}

export function AddFoodFlow({
  onAdd,
  onClose,
  exclude,
}: {
  onAdd: (food: Food, grams: number) => Promise<void>
  onClose: () => void
  /** Aliment à ne jamais proposer (une recette dans ses propres ingrédients). */
  exclude?: FoodRef
}) {
  const [ciqual, setCiqual] = useState<Food[]>([])
  const [ciqualError, setCiqualError] = useState(false)
  const custom = useLiveQuery(listCustomFoods) ?? []
  const favorites = useLiveQuery(listFavorites) ?? new Set<FoodRef>()
  const recents = useLiveQuery(() => recentFoodRefs()) ?? []
  const [query, setQuery] = useState('')
  const [step, setStep] = useState<'search' | 'quantity' | 'create' | 'scan' | 'lookup' | 'scanned'>('search')
  const [scanned, setScanned] = useState<{ code: string; result: LookupResult | null } | null>(null)
  const [selected, setSelected] = useState<Food | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    loadCiqual()
      .then((f) => alive && setCiqual(f.foods.map(rowToFood)))
      .catch(() => alive && setCiqualError(true))
    return () => {
      alive = false
    }
  }, [])

  const all = useMemo(() => [...custom, ...ciqual].filter((f) => f.ref !== exclude), [custom, ciqual, exclude])
  const byRef = useMemo(() => new Map(all.map((f) => [f.ref, f])), [all])
  const trimmed = query.trim()
  const results = useMemo(
    () => (trimmed ? searchFoods(trimmed, all, { favorites, recents }) : []),
    [trimmed, all, favorites, recents],
  )
  const favFoods = all.filter((f) => favorites.has(f.ref)).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  const recentFoods = recents.filter((r) => !favorites.has(r)).map((r) => byRef.get(r)).filter((f): f is Food => !!f)

  const pick = (f: Food) => {
    setSelected(f)
    setStatus(null)
    setStep('quantity')
  }

  /** Code lu : l'aliment perso qui le porte (même hors ligne), sinon Open Food Facts. */
  const onCode = async (code: string) => {
    setScanned({ code, result: null })
    setStep('lookup')
    const mine = await findCustomFoodByBarcode(code)
    if (mine) {
      pick(customToFood(mine))
      return
    }
    const result = await lookupProduct(code)
    setScanned({ code, result })
    setStep('scanned')
  }

  const list = (foods: Food[]) => (
    <ul className="list">
      {foods.map((f) => (
        <FoodRow key={f.ref} food={f} favorite={favorites.has(f.ref)} onPick={pick} />
      ))}
    </ul>
  )

  return (
    <div className="sheet" role="dialog" aria-label="Ajouter un aliment">
      <div className="sheet-inner">
        <div className="sheet-header">
          <strong>Ajouter un aliment</strong>
          <button onClick={onClose}>Terminé</button>
        </div>
        {step === 'quantity' && selected && (
          <QuantityStep
            food={selected}
            onBack={() => setStep('search')}
            onAdd={async (grams) => {
              await onAdd(selected, grams)
              setStatus(`« ${selected.name} » ajouté (${grams.toLocaleString('fr-FR')} g).`)
              setQuery('')
              setStep('search')
            }}
          />
        )}
        {step === 'create' && (
          <CustomFoodForm
            initialName={trimmed}
            onCancel={() => setStep('search')}
            onSaved={(f) => pick({ ref: f.ref, name: f.name, per100: f.per100, source: 'custom' })}
          />
        )}
        {step === 'scan' && (
          <LoadErrorBoundary>
            <Suspense fallback={<p className="muted">Ouverture de la caméra…</p>}>
              <Scanner onCode={(code) => void onCode(code)} onBack={() => setStep('search')} />
            </Suspense>
          </LoadErrorBoundary>
        )}
        {step === 'lookup' && scanned && (
          <div>
            <h2>Scanner un code-barres</h2>
            <div className="lookup" role="status">
              <div className="spinner" aria-hidden="true" />
              <p>Recherche du produit…</p>
              <p className="scan-code">{scanned.code}</p>
            </div>
          </div>
        )}
        {step === 'scanned' && scanned?.result && (
          <ScannedFoodStep code={scanned.code} initial={scanned.result} onSaved={pick} onCancel={() => setStep('search')} />
        )}
        {step === 'search' && (
          <>
            {status && (
              <p role="status" className="muted">
                {status}
              </p>
            )}
            {ciqualError && (
              <p className="banner">La table d'aliments n'est pas disponible pour l'instant. Tes aliments perso restent utilisables.</p>
            )}
            <label htmlFor="food-search">Rechercher un aliment</label>
            <div className="search-row">
              <input id="food-search" type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="poulet, riz, whey…" />
              <button className="scan-btn" aria-label="Scanner un code-barres" onClick={() => setStep('scan')}>
                {BARCODE_ICON}
                <span>Scanner</span>
              </button>
            </div>
            {trimmed ? (
              results.length > 0 ? list(results) : <p className="muted">Aucun aliment trouvé.</p>
            ) : (
              <>
                {favFoods.length > 0 && (
                  <>
                    <h3>Favoris</h3>
                    {list(favFoods)}
                  </>
                )}
                {recentFoods.length > 0 && (
                  <>
                    <h3>Récents</h3>
                    {list(recentFoods)}
                  </>
                )}
              </>
            )}
            <button style={{ marginTop: 16, width: '100%' }} onClick={() => setStep('create')}>
              Créer un aliment
            </button>
          </>
        )}
      </div>
    </div>
  )
}
