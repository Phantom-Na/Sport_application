import { parseDecimal } from './parseDecimal'

test.each([
  ['72,5', 72.5],
  ['72.5', 72.5],
  [' 80 ', 80],
  ['', null],
  ['abc', null],
  ['-3', null],
  ['0', null],
  ['1,2,3', null],
  ['12abc', null],
])('parseDecimal(%s)', (s, v) => expect(parseDecimal(s)).toBe(v))

test('zéro autorisé sur demande', () => expect(parseDecimal('0', { allowZero: true })).toBe(0))
test('zéro décimal autorisé sur demande', () => expect(parseDecimal('0,0', { allowZero: true })).toBe(0))
