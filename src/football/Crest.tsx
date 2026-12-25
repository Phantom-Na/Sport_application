/** Une étoile à cinq branches de rayon 10, au centre de l'écusson. */
const STAR = 'M29 18.6l3 6.6 7.2.8-5.4 4.8 1.5 7.1-6.3-3.6-6.3 3.6 1.5-7.1-5.4-4.8 7.2-.8z'

/** Écusson d'une division : ses initiales, ou l'étoile de la Ligue des champions. */
export const Crest = ({ name, badge, size, dim }: { name: string; badge: string; size: number; dim: boolean }) => (
  <svg className={dim ? 'crest dim' : 'crest'} data-rank={name} width={size} height={size} viewBox="0 0 58 58" aria-hidden="true">
    <path className="shield" d="M29 3L51 10V29Q51 46 29 55Q7 46 7 29V10Z" />
    {badge ? <text x="29" y="35" textAnchor="middle">{badge}</text> : <path className="star" d={STAR} />}
  </svg>
)
