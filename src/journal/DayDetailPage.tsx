import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink } from '../app/nav'
import { ROUTES } from '../app/router'
import { db } from '../db/db'
import { MICRO_KEYS, type DetailKey } from '../db/types'
import { toLocalDateKey } from '../lib/dates'
import { sumOptional, type OptionalTotal } from '../nutrition/nutrients'
import { FIBER_TARGET_G, MICRO_LABELS, microReferences, SALT_MAX_G } from '../nutrition/references'
import { listIntakes } from '../supplements/supplementsRepo'
import { fmtDayParts } from './format'
import { dayItemsOf, listMealsWithEntries } from './journalRepo'

/** Entier à partir de 100, sinon une décimale au plus. */
const fmtAmount = (n: number) => (n >= 100 ? Math.round(n) : n).toLocaleString('fr-FR', { maximumFractionDigits: 1 })

interface RowSpec {
  key: DetailKey
  label: string
  unit: string
  /** Repère du jour (le pourcentage et la barre s'en déduisent). */
  target?: number
  /** Texte à la place du pourcentage (le sel : un maximum, pas un objectif). */
  note?: string
}

function DetailRow({ spec, t }: { spec: RowSpec; t: OptionalTotal }) {
  const star = t.known && t.incomplete ? '*' : ''
  const pct = spec.target && t.known ? Math.round((t.total / spec.target) * 100) : null
  return (
    <li className="detail-row">
      <div className="detail-line">
        <span className="detail-name">{`${spec.label}${star}`}</span>
        {/* Montant et % restent ensemble : faute de place (320 px, 4 chiffres), ils passent sous le nom. */}
        <span className="detail-figures">
          <span className="detail-amount">
            {!t.known ? 'non renseigné' : spec.target ? `${fmtAmount(t.total)} / ${fmtAmount(spec.target)} ${spec.unit}` : `${fmtAmount(t.total)} ${spec.unit}`}
          </span>
          {pct !== null && <span className="detail-pct">{`${pct} %`}</span>}
        </span>
      </div>
      {t.known && spec.note && <p className="muted small detail-note">{spec.note}</p>}
      {pct !== null && (
        <div className="bar" aria-hidden="true">
          <div className="bar-fill" style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
      )}
    </li>
  )
}

/** Fibres, sucres, sel, vitamines et minéraux du jour `date`, face aux repères. */
export function DayDetailPage({ date }: { date: string }) {
  const meals = useLiveQuery(() => listMealsWithEntries(date), [date])
  const intakes = useLiveQuery(() => listIntakes(date), [date])
  const profile = useLiveQuery(() => db.profile.get('me'), [], null)
  const day = fmtDayParts(date)
  const back = date === toLocalDateKey(new Date()) ? ROUTES.today : `${ROUTES.today}?d=${date}`
  const loaded = meals !== undefined && intakes !== undefined && profile !== null
  const items = loaded ? dayItemsOf(meals.flatMap((m) => m.entries), intakes) : []
  const refs = loaded ? microReferences(profile, new Date()) : null

  const extras: RowSpec[] = [
    { key: 'fiber', label: 'Fibres', unit: 'g', target: FIBER_TARGET_G },
    { key: 'sugars', label: 'Sucres', unit: 'g' },
    { key: 'salt', label: 'Sel', unit: 'g', note: `repère : ${SALT_MAX_G} g au plus` },
  ]
  const micros: RowSpec[] = MICRO_KEYS.map((k) => ({ key: k, ...MICRO_LABELS[k], target: refs?.[k] }))
  const totals = new Map([...extras, ...micros].map((r) => [r.key, sumOptional(items, r.key)]))
  const anyStar = [...totals.values()].some((t) => t.known && t.incomplete)

  return (
    <main className="page day-detail">
      <BackLink to={back} />
      <h1>Détail du jour</h1>
      <p className="muted">{`${day.weekday} ${day.date}`}</p>
      {loaded && items.length === 0 && <p>Rien de noté ce jour-là.</p>}
      {loaded && items.length > 0 && (
        <>
          <section className="card">
            <h2>Fibres, sucres, sel</h2>
            <ul className="detail-list">
              {extras.map((r) => (
                <DetailRow key={r.key} spec={r} t={totals.get(r.key)!} />
              ))}
            </ul>
          </section>
          <section className="card">
            <h2>Vitamines et minéraux</h2>
            {!refs && <p className="muted">Renseigne ton profil pour voir les repères.</p>}
            <ul className="detail-list">
              {micros.map((r) => (
                <DetailRow key={r.key} spec={r} t={totals.get(r.key)!} />
              ))}
            </ul>
          </section>
          {anyStar && <p className="muted small">* certains aliments n'ont pas cette valeur : comptés 0.</p>}
          <p className="muted small">
            {refs
              ? `Repères ANSES 2021 pour ${profile?.sex === 'female' ? 'une femme' : 'un homme'} de ton âge. Hors gélules de vitamines et minéraux.`
              : 'Hors gélules de vitamines et minéraux.'}
          </p>
        </>
      )}
    </main>
  )
}
