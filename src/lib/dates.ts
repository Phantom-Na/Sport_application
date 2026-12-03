const pad = (n: number) => String(n).padStart(2, '0')

/** Date locale au format AAAA-MM-JJ (jamais via toISOString, qui est en UTC). */
export function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Âge en années révolues à la date `today` (date de naissance AAAA-MM-JJ). */
export function ageFromBirthDate(birthDate: string, today: Date): number {
  const [y, m, d] = birthDate.split('-').map(Number)
  let age = today.getFullYear() - y
  const beforeBirthday = today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)
  if (beforeBirthday) age -= 1
  return age
}
