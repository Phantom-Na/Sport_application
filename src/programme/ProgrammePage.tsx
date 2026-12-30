import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import type { CustomExercise } from '../db/types'
import { listCustomExercises } from '../workout/customExercisesRepo'
import { MODE_NAMES } from '../workout/modeNames'
import { adviceFor } from './advice'
import { AdviceCard } from './AdviceCard'
import { CATEGORY_NAMES, GROUPS, exerciseImages, exercisesOf, familiesOf, type Exercise, type Family, type MuscleGroup } from './exercises'
import { MuscleMap } from './MuscleMap'
import { RepdbCredit } from './RepdbCredit'

const href = (q: Record<string, string>) => `#${ROUTES.exercises}?${new URLSearchParams(q)}`
/** Formulaire d'un exercice perso (`id` pour le modifier), avec la page de la bibliothèque où revenir. */
const formHref = (q: Record<string, string>) => `#${ROUTES.customExercise}?${new URLSearchParams(q)}`
const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`
/** Au-delà, une rangée de boutons devient trop longue à faire défiler : menu déroulant natif (roue de l'iPhone). */
const MAX_CHIPS = 12
/** Position atteinte dans la liste de chaque groupe, pour y revenir avec « Retour ». */
const listScroll = new Map<string, number>()
/** `retour` n'accepte qu'une page de Sport (ex. la séance en cours). */
function safeBack(raw: string | null): string | undefined {
  return raw && /^\/programme(\/[a-z-]+)*$/.test(raw) ? raw : undefined
}

/** Groupe, famille et variante d'un exercice (premier groupe où il apparaît). */
function locate(id: string): { group: MuscleGroup; family: Family; variant: Exercise } | undefined {
  for (const group of GROUPS)
    for (const family of familiesOf(group)) {
      const variant = family.variants.find((v) => v.id === id)
      if (variant) return { group, family, variant }
    }
  return undefined
}

/**
 * Bibliothèque d'exercices : groupes musculaires, familles, variantes avec démonstration, muscles et exécution.
 * `?exercice=<id>` ouvre directement la fiche d'un exercice ; `retour` choisit la page du lien « Retour ».
 */
export function ProgrammePage({ params = new URLSearchParams() }: { params?: URLSearchParams }) {
  const chipsRef = useRef<HTMLUListElement>(null)
  const customs = useLiveQuery(listCustomExercises, [])
  const customsOf = (g: MuscleGroup): CustomExercise[] => (customs ?? []).filter((c) => c.group === g.id)
  const exerciseId = params.get('exercice')
  const found = exerciseId ? locate(exerciseId) : undefined
  const back = safeBack(params.get('retour'))
  const keep: Record<string, string> = back ? { retour: back } : {}
  const group = found?.group ?? GROUPS.find((g) => g.id === params.get('groupe'))
  const families = group ? familiesOf(group) : []
  const family = found?.family ?? families.find((f) => f.id === params.get('exo'))
  const variant = found?.variant ?? (family && (family.variants.find((v) => v.id === params.get('v')) ?? family.variants[0]))
  const query = params.toString()
  const here = ROUTES.exercises + (query ? `?${query}` : '')
  const groupId = group?.id
  const familyId = family?.id
  useEffect(() => {
    // Un nouvel écran s'ouvre en haut (le navigateur garderait sinon la position de la longue liste),
    // sauf la liste d'un groupe, retrouvée là où on l'avait laissée. Changer de variante ne bouge rien.
    const onList = groupId !== undefined && familyId === undefined
    window.scrollTo(0, (onList && listScroll.get(groupId)) || 0)
    if (!onList) return
    const remember = () => listScroll.set(groupId, window.scrollY)
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [groupId, familyId])
  useEffect(() => {
    // Garde la variante choisie visible dans la rangée défilante (absent de certains navigateurs de test).
    chipsRef.current?.querySelector<HTMLElement>('[aria-current]')?.scrollIntoView?.({ inline: 'center', block: 'nearest' })
  }, [variant?.id])

  if (group && family && variant) {
    const several = family.variants.length > 1
    const [first, second] = exerciseImages(variant)
    const sheet = adviceFor(variant.id)
    return (
      <main className="page">
        <BackLink to={back ?? `${ROUTES.exercises}?groupe=${group.id}`} />
        <PageHeader title={family.title} from={here} />
        {several && (
          <>
            <p className="muted variant-count">{family.variants.length} variantes</p>
            {family.variants.length > MAX_CHIPS ? (
              <div className="variant-picker">
                <select
                  aria-label="Variante"
                  value={variant.id}
                  onChange={(e) => {
                    window.location.hash = href({ groupe: group.id, exo: family.id, v: e.target.value, ...keep })
                  }}
                >
                  {family.variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <ul className="variant-chips" aria-label="Variantes" ref={chipsRef}>
                {family.variants.map((v) => (
                  <li key={v.id}>
                    <a className={`chip-link${v.id === variant.id ? ' active' : ''}`} aria-current={v.id === variant.id ? 'true' : undefined} href={href({ groupe: group.id, exo: family.id, v: v.id, ...keep })}>
                      {v.name}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        <section className="card">
          <h2 className="section-title">Démonstration</h2>
          <div className="demo" key={variant.id}>
            <img src={asset(first)} alt={`${variant.name} : ${second ? 'position de départ' : 'illustration'}`} />
            {second && <img className="demo-end" src={asset(second)} alt="" aria-hidden="true" />}
          </div>
          {second && <p className="muted demo-caption">Départ ⇄ effort</p>}
        </section>
        {variant.primary.length > 0 && (
          <section className="card">
            <h2 className="section-title">Muscles cibles</h2>
            <MuscleMap primary={variant.primary} secondary={variant.secondary} />
          </section>
        )}
        <section className="card">
          <h2 className="section-title">Exécution</h2>
          {several && <h3 className="variant-name">{variant.name}</h3>}
          <ol className="steps" aria-label="Étapes">{variant.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          {variant.tips.length > 0 && (
            <>
              <h3 className="tips-title">Conseils</h3>
              <ul className="tips" aria-label="Conseils">{variant.tips.map((t) => <li key={t}>{t}</li>)}</ul>
            </>
          )}
        </section>
        {sheet && <AdviceCard sheet={sheet} />}
        <RepdbCredit />
      </main>
    )
  }

  if (group) {
    return (
      <main className="page">
        <BackLink to={ROUTES.exercises} />
        <PageHeader title={group.name} from={here} />
        <ul className="list settings-list">
          {customsOf(group).map((c) => (
            <li key={c.id}>
              <a href={formHref({ id: c.id, retour: `${ROUTES.exercises}?groupe=${group.id}` })}>
                {c.name} <span className="muted link-detail">À toi</span>
              </a>
            </li>
          ))}
          {families.map((f) => (
            <li key={f.id}>
              <a href={href({ groupe: group.id, exo: f.id })}>
                {f.title} <span className="muted link-detail">{f.variants.length > 1 ? `${f.variants.length} variantes` : CATEGORY_NAMES[f.variants[0].category]}</span>
              </a>
            </li>
          ))}
        </ul>
        <RepdbCredit />
      </main>
    )
  }

  return (
    <main className="page">
      <BackLink to={ROUTES.strength} />
      <PageHeader title="Exercices" from={here} />
      <h2 className="section-title">Mes exercices</h2>
      {customs && customs.length > 0 && (
        <ul className="list settings-list custom-list">
          {customs.map((c) => (
            <li key={c.id}>
              <a href={formHref({ id: c.id, retour: ROUTES.exercises })}>
                {c.name} <span className="muted link-detail">{GROUPS.find((g) => g.id === c.group)?.name ?? MODE_NAMES[c.mode]}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {customs?.length === 0 && <p className="muted">Il te manque un exercice ou une machine ? Crée-le : tu le retrouveras dans « Choisir un exercice ».</p>}
      <a className="button-link ghost" href={formHref({ retour: ROUTES.exercises })}>Créer un exercice</a>
      <h2 className="section-title">Par muscle</h2>
      <div className="group-grid">
        {GROUPS.map((g) => (
          <a key={g.id} className="group-tile" href={href({ groupe: g.id })}>
            <strong>{g.name}</strong>
            <span>{plural(exercisesOf(g).length + customsOf(g).length, 'exercice')}</span>
          </a>
        ))}
      </div>
      <RepdbCredit />
    </main>
  )
}
