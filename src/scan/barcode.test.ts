import { expect, test } from 'vitest'
import { checkDigitOk, expandUpcE, normalizeBarcode, parseTypedBarcode } from './barcode'

test('EAN-13, EAN-8, UPC-A, UPC-E', () => {
  expect(normalizeBarcode('3017620422003', 'ean_13')).toBe('3017620422003')
  expect(normalizeBarcode('96385074', 'ean_8')).toBe('96385074')
  expect(normalizeBarcode('036000291452', 'upc_a')).toBe('0036000291452')
  expect(expandUpcE('04252614')).toBe('042100005264')
  expect(normalizeBarcode('04252614', 'upc_e')).toBe('0042100005264')
  expect(normalizeBarcode('3017620422004', 'ean_13')).toBeNull()
  expect(normalizeBarcode('123', 'ean_13')).toBeNull()
})

test('UPC-E : les quatre règles de développement et le système de numérotation', () => {
  // d6 = 0..2 : NS d1 d2 d6 0000 d3 d4 d5 C
  expect(expandUpcE('01234505')).toBe('012000003455')
  // d6 = 3 : NS d1 d2 d3 00000 d4 d5 C
  expect(expandUpcE('01234531')).toBe('012300000451')
  // d6 = 4 : NS d1 d2 d3 d4 00000 d5 C
  expect(expandUpcE('01234543')).toBe('012340000053')
  // d6 = 5..9 : NS d1 d2 d3 d4 d5 0000 d6 C
  expect(expandUpcE('01234572')).toBe('012345000072')
  expect(expandUpcE('21234505')).toBeNull()
  expect(expandUpcE('01234506')).toBeNull()
  expect(expandUpcE('0123450')).toBeNull()
})

test('chiffre de contrôle GS1 sur 8, 12 et 13 chiffres', () => {
  expect(checkDigitOk('96385074')).toBe(true)
  expect(checkDigitOk('036000291452')).toBe(true)
  expect(checkDigitOk('3017620422003')).toBe(true)
  expect(checkDigitOk('3017620422004')).toBe(false)
  expect(checkDigitOk('12345')).toBe(false)
  expect(checkDigitOk('30176204220a3')).toBe(false)
})

test('numéro tapé', () => {
  expect(parseTypedBarcode(' 3017620 422003 ')).toBe('3017620422003')
  expect(parseTypedBarcode('036000291452')).toBe('0036000291452')
  expect(parseTypedBarcode('96385074')).toBe('96385074')
  for (const bad of ['3017620422004', '30176204', '301762042200a', '', '12345678901234'])
    expect(parseTypedBarcode(bad)).toBeNull()
})
