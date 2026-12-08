import { useEffect, useRef } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { CATEGORY_NAMES, EXERCISES, GROUPS, exerciseImages, exercisesOf, familiesOf } from './exercises'
import { MuscleMap } from './MuscleMap'

const href = (q: Record<string, string>) => `#${ROUTES.exercises}?${new URLSearchParams(q)}`
const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`
/** Au-delà, une rangée de boutons devient trop longue à faire défiler : menu déroulant natif (roue de l'iPhone). */
const MAX_CHIPS = 12
/** Position atteinte dans la liste de chaque groupe, pour y revenir avec « Retour ». */
const listScroll = new Map<string, number>()
/** Relaxation n'est pas un groupe musculaire. */
const MUSCLE_GROUP_COUNT = GROUPS.filter((g) => g.muscles.length > 0).length

type View = 'home' | 'waiting' | 'library'

/** L'accueil s'ouvre seul : aucun sous-onglet d'office. Les anciens liens `#/programme?groupe=…` mènent toujours à la bibliothèque. */
function viewOf(path: string, params: URLSearchParams): View {
  if (path === ROUTES.exercises || (path === ROUTES.programme && params.has('groupe'))) return 'library'
  if (path === ROUTES.myProgramme) return 'waiting'
  return 'home'
}

function ProgrammeHome() {
  return (
    <main className="page">
      <PageHeader title="Programme" from={ROUTES.programme} />
      <div className="hub">
        <a className="hub-card" href={`#${ROUTES.myProgramme}`}>
          <span className="hub-text">
            <strong>Mon programme</strong>
            <span>Tes séances et ton échelon</span>
            <span className="hub-soon">Bientôt</span>
          </span>
          <span className="hub-chevron" aria-hidden="true">›</span>
        </a>
        <a className="hub-card" href={`#${ROUTES.exercises}`}>
          <span className="hub-text">
            <strong>Exercices</strong>
            <span>
              {EXERCISES.length} exercices · {MUSCLE_GROUP_COUNT} groupes musculaires
            </span>
          </span>
          <span className="hub-chevron" aria-hidden="true">›</span>
        </a>
      </div>
    </main>
  )
}

function MyProgrammeWaiting() {
  return (
    <main className="page">
      <BackLink to={ROUTES.programme} />
      <PageHeader title="Mon programme" from={ROUTES.myProgramme} />
      <div className="card">
        <p>Ton programme arrive bientôt : tes séances, avec l'expérience et les échelons.</p>
      </div>
    </main>
  )
}

/** Mention exigée par la licence gratuite de RepDB, visible partout où ses données apparaissent. */
function RepdbCredit() {
  return (
    <p className="muted credit">
      <a href="https://repdb.co" rel="nofollow noopener" target="_blank">Exercise data by RepDB (repdb.co)</a>
    </p>
  )
}

/** Onglet Programme : accueil, puis la bibliothèque (groupes musculaires, familles, variantes avec démonstration, muscles et exécution). */
export function ProgrammePage({ path, params = new URLSearchParams() }: { path: string; params?: URLSearchParams }) {
  const chipsRef = useRef<HTMLUListElement>(null)
  const view = viewOf(path, params)
  const group = view === 'library' ? GROUPS.find((g) => g.id === params.get('groupe')) : undefined
  const families = group ? familiesOf(group) : []
  const family = families.find((f) => f.id === params.get('exo'))
  const variant = family && (family.variants.find((v) => v.id === params.get('v')) ?? family.variants[0])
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
  }, [view, groupId, familyId])
  useEffect(() => {
    // Garde la variante choisie visible dans la rangée défilante (absent de certains navigateurs de test).
    chipsRef.current?.querySelector<HTMLElement>('[aria-current]')?.scrollIntoView?.({ inline: 'center', block: 'nearest' })
  }, [variant?.id])

  if (view === 'home') return <ProgrammeHome />
  if (view === 'waiting') return <MyProgrammeWaiting />

  if (group && family && variant) {
    const several = family.variants.length > 1
    const [first, second] = exerciseImages(variant)
    return (
      <main className="page">
        <BackLink to={`${ROUTES.exercises}?groupe=${group.id}`} />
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
                    window.location.hash = href({ groupe: group.id, exo: family.id, v: e.target.value })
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
                    <a className={`chip-link${v.id === variant.id ? ' active' : ''}`} aria-current={v.id === variant.id ? 'true' : undefined} href={href({ groupe: group.id, exo: family.id, v: v.id })}>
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
      <BackLink to={ROUTES.programme} />
      <PageHeader title="Exercices" from={here} />
      <h2 className="section-title">Par muscle</h2>
      <div className="group-grid">
        {GROUPS.map((g) => (
          <a key={g.id} className="group-tile" href={href({ groupe: g.id })}>
            <strong>{g.name}</strong>
            <span>{plural(exercisesOf(g).length, 'exercice')}</span>
          </a>
        ))}
      </div>
      <RepdbCredit />
    </main>
  )
}
