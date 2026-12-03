/** Lit un nombre positif saisi au clavier (virgule ou point). Renvoie null si invalide. */
export function parseDecimal(raw: string, opts: { allowZero?: boolean } = {}): number | null {
  const s = raw.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const n = Number(s)
  if (!Number.isFinite(n)) return null
  if (n === 0 && !opts.allowZero) return null
  return n
}
