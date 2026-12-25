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

function keyToUtc(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

/** Ajoute n jours à une date AAAA-MM-JJ. */
export function addDays(dateKey: string, n: number): string {
  const d = new Date(keyToUtc(dateKey) + n * 86_400_000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

/** Nombre de jours entre deux dates AAAA-MM-JJ (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((keyToUtc(b) - keyToUtc(a)) / 86_400_000)
}

/** Jour de la semaine d'une date AAAA-MM-JJ : 0 = lundi … 6 = dimanche. */
export function weekdayMondayFirst(dateKey: string): number {
  return (new Date(keyToUtc(dateKey)).getUTCDay() + 6) % 7
}

/** Lundi de la semaine d'une date AAAA-MM-JJ. */
export function weekStartKey(dateKey: string): string {
  return addDays(dateKey, -weekdayMondayFirst(dateKey))
}

/** Heure locale « HH:MM ». */
export function nowTimeHHMM(now: Date): string {
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`
}
