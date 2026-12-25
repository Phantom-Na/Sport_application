import { BackLink, PageHeader } from '../app/nav'
import { ROUTES } from '../app/router'
import type { Ride } from '../db/types'
import { NBSP } from '../lib/text'
import { fmt, shortDate } from '../workout/format'
import { XpBar } from '../workout/RankCard'
import { useProgramData } from '../workout/useProgramData'
import { formatClimb } from './format'
import { ClimbCard, PeakIcon } from './Peak'
import { SUMMITS, climbing } from './rides'

/** Sommets : la montée en cours, les totaux et les 12 sommets. */
export function SummitsPage() {
  const data = useProgramData()
  return (
    <main className="page bike-theme" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.riding} />
      <PageHeader title="Sommets" from={ROUTES.summits} />
      {data && <Summits rides={data.rides} />}
    </main>
  )
}

function Summits({ rides }: { rides: Ride[] }) {
  const now = new Date()
  const climb = climbing(rides)
  const { total, reached, here, reachedOn } = climb
  return (
    <>
      <ClimbCard climb={climb} />
      <div className="card totals" role="group" aria-label="Totaux">
        <span><strong className="accent">{formatClimb(total)}</strong><span className="muted small">grimpés</span></span>
        <span><strong>{rides.length}</strong><span className="muted small">{rides.length > 1 ? 'sorties' : 'sortie'}</span></span>
        <span><strong>{reached}</strong><span className="muted small">{reached > 1 ? 'sommets' : 'sommet'}</span></span>
      </div>
      <ol className="card journey">
        {SUMMITS.map(({ name, height }, i) => {
          const state = i < reached ? 'past' : i === reached ? 'current' : 'future'
          return (
            <li key={name} className={state} aria-label={`${i + 1} ${name}`}>
              <span className="journey-planet"><PeakIcon summit={i} size={50} dim={state === 'future'} /></span>
              <span className="journey-text">
                <span><span className="muted small">{i + 1}</span> <strong>{name}</strong></span>
                {state === 'current' ? (
                  <>
                    <XpBar share={here / height} />
                    <span className="accent small">{`${fmt(here)}${NBSP}/${NBSP}${formatClimb(height)}`}</span>
                  </>
                ) : (
                  <span className="muted small">{`${formatClimb(height)}${state === 'past' ? ` · gravi le ${shortDate(`${reachedOn[i]}T12:00:00`, now)}` : ''}`}</span>
                )}
              </span>
              {state === 'past' && <span className="check" aria-label="gravi">✓</span>}
              {state === 'current' && <span className="pill">Toi</span>}
            </li>
          )
        })}
      </ol>
    </>
  )
}
