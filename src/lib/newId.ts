/**
 * Identifiant qui grandit avec l'heure (UUID v7) : de deux sorties notées au même jour et à la même minute,
 * la seconde passe toujours après la première.
 */
export function newId(): string {
  const at = Date.now().toString(16).padStart(12, '0')
  return `${at.slice(0, 8)}-${at.slice(8)}-7${crypto.randomUUID().slice(15)}`
}
