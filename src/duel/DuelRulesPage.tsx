import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink } from '../app/nav'
import { ROUTES } from '../app/router'
import { toLocalDateKey } from '../lib/dates'
import { NBSP } from '../lib/text'
import { useNow } from '../lib/useNow'
import { duelDay } from './duel'
import { LIMIT, rivalName } from './format'
import { readDuel } from './duelRepo'

/** Le contrat signé, en court : un titre et ce qu'il demande. */
const RULES: [string, string][] = [
  ['Chaque jour', `Autant de pompes que le numéro du jour${NBSP}: 1 le 1er${NBSP}janvier, 365 le 31${NBSP}décembre.`],
  ['En plusieurs fois si tu veux', 'Dans la même journée. Jamais la veille ni le lendemain.'],
  ['Une pompe compte si…', 'La poitrine descend près du sol, les bras se tendent en haut, le corps reste gainé. Pas sur les genoux.'],
  [`La vidéo avant ${LIMIT}`, `On te reconnaît et on voit toutes les pompes du jour, en une ou plusieurs vidéos. L’autre peut la contester jusqu’au lendemain ${LIMIT}. Les vidéos restent entre vous.`],
  ['Le premier qui perd paie le restaurant', `Un jour sans toutes ses pompes ou sans vidéo à l’heure, et c’est perdu. Le restaurant se paie dans les 30${NBSP}jours, 40${NBSP}€ au plus, et c’est le gagnant qui le choisit.`],
  ['À égalité', 'Si vous perdez le même jour, ou si vous tenez tous les deux jusqu’au bout, chacun paie sa part.'],
  ['Un souci technique', 'Filme ta vidéo le jour même et envoie-la dès que possible, si l’autre est d’accord.'],
]

/** Les règles du contrat, et le chemin de la pause. */
export function DuelRulesPage() {
  const data = useLiveQuery(readDuel, [])
  const today = toLocalDateKey(useNow())
  const now = data && duelDay(today, data.pauses)
  return (
    <main className="page duel-theme" aria-busy={data ? undefined : true}>
      <BackLink to={ROUTES.duel} />
      <h1>Les règles</h1>
      <ul className="card duel-rules">
        {RULES.map(([title, text]) => (
          <li key={title}><strong>{title}</strong> {text}</li>
        ))}
      </ul>
      <section className="duel-hero" aria-label="Blessé ou malade">
        <p className="duel-day">Blessé ou malade</p>
        <p>{`Préviens ${rivalName(data?.rival)} le jour même. Le défi s’arrête pour vous deux. À la reprise, vous repartez au même nombre et la date de fin recule d’autant.`}</p>
        {now !== undefined && now !== 'before' && now !== 'over' && (
          <a className="button-link primary" href={`#${ROUTES.duelPause}`}>{now === 'paused' ? 'Reprendre le défi' : 'Mettre en pause'}</a>
        )}
      </section>
    </main>
  )
}
