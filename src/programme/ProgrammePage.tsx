import { useEffect, useRef } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import { GROUPS, variantImages } from './exercises'
import { MuscleMap } from './MuscleMap'

const href = (q: Record<string, string>) => `#${ROUTES.programme}?${new URLSearchParams(q)}`
const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`

/** Mention exigée par la licence gratuite de RepDB, visible partout où ses images apparaissent. */
function RepdbCredit() {
  return (
    <p className="muted credit">
      <a href="https://repdb.co" rel="nofollow noopener" target="_blank">Exercise data by RepDB (repdb.co)</a>
    </p>
  )
}

/** Onglet Programme : exercices par groupe musculaire, puis variantes avec démonstration, muscles et exécution. */
export function ProgrammePage({ params = new URLSearchParams() }: { params?: URLSearchParams }) {
  const chipsRef = useRef<HTMLUListElement>(null)
  const group = GROUPS.find((g) => g.id === params.get('groupe'))
  const exercise = group?.exercises.find((e) => e.id === params.get('exo'))
  const variant = exercise && (exercise.variants.find((v) => v.id === params.get('v')) ?? exercise.variants[0])
  const query = params.toString()
  const here = ROUTES.programme + (query ? `?${query}` : '')
  useEffect(() => {
    // Garde la variante choisie visible dans la rangée défilante (absent de certains navigateurs de test).
    chipsRef.current?.querySelector<HTMLElement>('[aria-current]')?.scrollIntoView?.({ inline: 'center', block: 'nearest' })
  }, [variant?.id])

  if (group && exercise && variant) {
    const [start, peak] = variantImages(variant)
    return (
      <main className="page">
        <BackLink to={`${ROUTES.programme}?groupe=${group.id}`} />
        <PageHeader title={exercise.name} from={here} />
        <p className="muted variant-count">{exercise.variants.length} variantes</p>
        <ul className="variant-chips" aria-label="Variantes" ref={chipsRef}>
          {exercise.variants.map((v) => (
            <li key={v.id}>
              <a className={`chip-link${v.id === variant.id ? ' active' : ''}`} aria-current={v.id === variant.id ? 'true' : undefined} href={href({ groupe: group.id, exo: exercise.id, v: v.id })}>
                {v.name}
              </a>
            </li>
          ))}
        </ul>
        <section className="card">
          <h2 className="section-title">Démonstration</h2>
          <div className="demo" key={variant.id}>
            <img src={asset(start)} alt={`${exercise.name}, ${variant.name} : position de départ`} />
            <img className="demo-end" src={asset(peak)} alt="" aria-hidden="true" />
          </div>
          <p className="muted demo-caption">Départ ⇄ effort</p>
        </section>
        <section className="card">
          <h2 className="section-title">Muscles cibles</h2>
          <MuscleMap primary={variant.primary} secondary={variant.secondary} />
        </section>
        <section className="card">
          <h2 className="section-title">Exécution</h2>
          <ol className="steps" aria-label="Étapes">{variant.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          {variant.tip && <p className="tip">Conseil : {variant.tip}</p>}
        </section>
        <RepdbCredit />
      </main>
    )
  }

  if (group) {
    const others = group.count - group.exercises.reduce((n, e) => n + e.variants.length, 0)
    return (
      <main className="page">
        <BackLink to={ROUTES.programme} />
        <PageHeader title={group.name} from={here} />
        <ul className="list settings-list">
          {group.exercises.map((e) => (
            <li key={e.id}><a href={href({ groupe: group.id, exo: e.id })}>{e.name} <span className="muted link-detail">{e.variants.length} variantes</span></a></li>
          ))}
        </ul>
        {others > 0 && <p className="muted">{others} autres exercices arrivent bientôt.</p>}
        <RepdbCredit />
      </main>
    )
  }

  return (
    <main className="page">
      <PageHeader title="Programme" from={here} />
      <h2 className="section-title">Exercices par muscle</h2>
      <div className="group-grid">
        {GROUPS.map((g) =>
          g.exercises.length > 0 ? (
            <a key={g.id} className="group-tile" href={href({ groupe: g.id })}><strong>{g.name}</strong><span>{g.count} exercices</span></a>
          ) : (
            <div key={g.id} className="group-tile off" aria-disabled="true"><strong>{g.name}</strong><span>{g.count} exercices · bientôt</span></div>
          ),
        )}
      </div>
      <RepdbCredit />
    </main>
  )
}
