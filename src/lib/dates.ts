const pad = (n: number) => String(n).padStart(2, '0')

/** Date locale au format AAAA-MM-JJ (jamais via toISOString, qui est en UTC). */
export function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
