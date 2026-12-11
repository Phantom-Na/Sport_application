// Forme unique d'un code-barres de produit alimentaire, pour le comparer à celui d'un aliment perso :
// chiffres seuls ; UPC-A (12 chiffres) → EAN-13 avec un 0 devant ; UPC-E développé en UPC-A puis idem ;
// EAN-8 gardé sur 8 chiffres.

export type BarcodeFormat = 'ean_13' | 'ean_8' | 'upc_a' | 'upc_e'

const DIGITS = /^\d+$/

/** Chiffre de contrôle GS1 (modulo 10) d'un code de 8, 12 ou 13 chiffres. */
export function checkDigitOk(digits: string): boolean {
  if (!DIGITS.test(digits) || ![8, 12, 13].includes(digits.length)) return false
  const body = digits.slice(0, -1)
  let sum = 0
  for (let i = 0; i < body.length; i++) {
    // En partant de la droite du corps : poids 3, 1, 3, 1…
    const weight = (body.length - 1 - i) % 2 === 0 ? 3 : 1
    sum += Number(body[i]) * weight
  }
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1])
}

/** UPC-E (8 chiffres : NS d1…d6 C) → UPC-A sur 12 chiffres, ou null si le code n'est pas un UPC-E valable. */
export function expandUpcE(upce: string): string | null {
  if (upce.length !== 8 || !DIGITS.test(upce)) return null
  const ns = upce[0]
  if (ns !== '0' && ns !== '1') return null
  const [d1, d2, d3, d4, d5, d6] = upce.slice(1, 7)
  const check = upce[7]
  let body: string
  if (d6 <= '2') body = `${d1}${d2}${d6}0000${d3}${d4}${d5}`
  else if (d6 === '3') body = `${d1}${d2}${d3}00000${d4}${d5}`
  else if (d6 === '4') body = `${d1}${d2}${d3}${d4}00000${d5}`
  else body = `${d1}${d2}${d3}${d4}${d5}0000${d6}`
  const upca = `${ns}${body}${check}`
  return checkDigitOk(upca) ? upca : null
}

/** Code lu par la caméra → forme enregistrée, ou null s'il n'est pas valable. */
export function normalizeBarcode(raw: string, format: BarcodeFormat): string | null {
  const code = raw.trim()
  switch (format) {
    case 'ean_13':
      return code.length === 13 && checkDigitOk(code) ? code : null
    case 'ean_8':
      return code.length === 8 && checkDigitOk(code) ? code : null
    case 'upc_a':
      return code.length === 12 && checkDigitOk(code) ? `0${code}` : null
    case 'upc_e': {
      const upca = expandUpcE(code)
      return upca ? `0${upca}` : null
    }
  }
}

/** Numéro tapé à la main : espaces ignorés ; 8 chiffres → EAN-8, 12 → UPC-A, 13 → EAN-13 ; contrôle juste. */
export function parseTypedBarcode(text: string): string | null {
  const code = text.replace(/\s+/g, '')
  if (code.length === 8) return normalizeBarcode(code, 'ean_8')
  if (code.length === 12) return normalizeBarcode(code, 'upc_a')
  if (code.length === 13) return normalizeBarcode(code, 'ean_13')
  return null
}
