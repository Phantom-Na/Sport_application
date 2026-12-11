import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CustomFoodForm, type FoodPrefill } from '../foods/CustomFoodForm'
import { attachBarcode, customToFood, listCustomFoodsWithoutBarcode } from '../foods/foodsRepo'
import type { Food } from '../foods/types'
import { TAP_GUARD_MS, useInFlight } from '../lib/useInFlight'
import { lookupProduct, type LookupResult } from './openFoodFacts'

const BANNERS: Record<LookupResult['kind'], string> = {
  found: "Trouvé sur Open Food Facts. Vérifie les valeurs avec l'étiquette avant d'enregistrer.",
  unknown: "Produit inconnu d'Open Food Facts. Recopie l'étiquette une fois : au prochain scan, l'appli le retrouvera.",
  offline: "Pas de connexion : impossible de chercher ce produit. Recopie l'étiquette, ou réessaie quand tu auras du réseau.",
  down: "Open Food Facts ne répond pas pour l'instant. Recopie l'étiquette, ou réessaie dans un moment.",
}

/**
 * Après un scan sans aliment perso à ce code : formulaire « Créer un aliment » avec le code, prérempli si Open Food
 * Facts connaît le produit, « Réessayer » sans réseau ou en panne, et rattachement du code à un aliment existant.
 */
export function ScannedFoodStep({
  code,
  initial,
  lookup = lookupProduct,
  onSaved,
  onCancel,
}: {
  code: string
  initial: LookupResult
  lookup?: (code: string) => Promise<LookupResult>
  onSaved: (food: Food) => void
  onCancel: () => void
}) {
  const [result, setResult] = useState<LookupResult>(initial)
  const [choosing, setChoosing] = useState(false)
  const [retrying, retry] = useInFlight()
  const [attaching, attach] = useInFlight()
  // La liste prend la place du lien : sans délai de garde, le second toucher d'un double toucher rattacherait le code
  // à l'aliment arrivé sous le doigt. Ses lignes restent inactives un instant après l'ouverture.
  const [fresh, setFresh] = useState(false)
  useEffect(() => {
    if (!fresh) return
    const t = window.setTimeout(() => setFresh(false), TAP_GUARD_MS)
    return () => window.clearTimeout(t)
  }, [fresh])
  const openList = () => {
    setFresh(true)
    setChoosing(true)
  }
  const others = useLiveQuery(listCustomFoodsWithoutBarcode) ?? []

  // Un nouvel objet seulement quand le résultat change : le formulaire ne remplit ses champs vides qu'à ce moment-là.
  const prefill = useMemo<FoodPrefill | undefined>(
    () => (result.kind === 'found' ? { name: result.prefill.name, per100: result.prefill.per100 } : undefined),
    [result],
  )
  const found = result.kind === 'found'
  const canRetry = result.kind === 'offline' || result.kind === 'down'

  const header = (
    <>
      <h2>Nouvel aliment</h2>
      <p className="muted small scan-code-line">{`Code-barres ${code}`}</p>
      <p className="banner" role="status">
        {BANNERS[result.kind]}
      </p>
      {canRetry && (
        <div className="retry-row">
          <button disabled={retrying} onClick={() => retry(async () => setResult(await lookup(code)))}>
            Réessayer
          </button>
        </div>
      )}
      {others.length > 0 && (
        <button className="link-button" onClick={openList}>
          C'est déjà un de mes aliments
        </button>
      )}
    </>
  )

  return (
    <div>
      {choosing && (
        <div>
          <h2>Lequel de tes aliments ?</h2>
          <ul className="list" inert={fresh}>
            {others.map((f) => (
              <li key={f.id}>
                <button
                  className="food-pick"
                  disabled={attaching || fresh}
                  onClick={() =>
                    attach(async () => {
                      await attachBarcode(f.id, code)
                      onSaved(customToFood(f))
                    })
                  }
                >
                  <span className="entry-name">{f.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="row" style={{ marginTop: 16 }}>
            <button onClick={() => setChoosing(false)}>Retour</button>
          </div>
        </div>
      )}
      {/* Caché, pas démonté : ce qui est tapé reste quand on revient. */}
      <div hidden={choosing}>
        <CustomFoodForm
          barcode={code}
          prefill={prefill}
          portionGrams={found ? result.prefill.servingGrams : null}
          header={header}
          footer={found ? <p className="muted small off-note">Données Open Food Facts, licence ODbL.</p> : null}
          onCancel={onCancel}
          onSaved={(f) => onSaved({ ref: f.ref, name: f.name, per100: f.per100, source: 'custom' })}
        />
      </div>
    </div>
  )
}
