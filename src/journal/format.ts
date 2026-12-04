export const fmtInt = (n: number) => Math.round(n).toLocaleString('fr-FR')

export function fmtSigned(n: number): string {
  const r = Math.round(n)
  if (r === 0) return '0'
  return `${r > 0 ? '+' : '−'}${Math.abs(r).toLocaleString('fr-FR')}`
}

export const fmtGrams = (g: number) => `${g.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} g`

/** Date du jour en deux parties : { weekday: 'vendredi', date: '4 décembre 2026' } */
export function fmtDayParts(key: string): { weekday: string; date: string } {
  const d = new Date(`${key}T12:00:00`)
  return {
    weekday: d.toLocaleDateString('fr-FR', { weekday: 'long' }),
    date: d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
  }
}

/** Pourcentage arrondi de la cible (0 sans cible). */
export const percentOf = (value: number, target: number) => (target > 0 ? Math.round((value / target) * 100) : 0)
