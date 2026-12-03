export const fmtInt = (n: number) => Math.round(n).toLocaleString('fr-FR')

export function fmtSigned(n: number): string {
  const r = Math.round(n)
  if (r === 0) return '0'
  return `${r > 0 ? '+' : '−'}${Math.abs(r).toLocaleString('fr-FR')}`
}

export const fmtGrams = (g: number) => `${g.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} g`

export const fmtDayLong = (key: string) =>
  new Date(`${key}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })
