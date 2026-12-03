import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildCiqualFile, parseTeneur } from './parse'

const dir = join(__dirname, '__fixtures__')
const fixtures = {
  alim: readFileSync(join(dir, 'alim.xml'), 'utf8'),
  const: readFileSync(join(dir, 'const.xml'), 'utf8'),
  compo: readFileSync(join(dir, 'compo.xml'), 'utf8'),
}

test.each([
  ['12,5', 12.5],
  ['traces', 0],
  ['< 0,5', 0],
  ['-', null],
  [undefined, null],
  [' 157 ', 157],
])('parseTeneur(%s)', (r, v) => expect(parseTeneur(r)).toBe(v))

test('aliment sans énergie exclu, tri par nom', () => {
  const f = buildCiqualFile(fixtures, '2020')
  expect(f.version).toBe('2020')
  expect(f.foods.map((r) => r[1])).toEqual(['Œuf, cru', 'Pâtes sèches, cuites', 'Poulet, filet, sans peau, cuit'])
})

test('valeurs converties', () => {
  const f = buildCiqualFile(fixtures, '2020')
  expect(f.foods.find((r) => r[0] === 9811)).toEqual([9811, 'Pâtes sèches, cuites', 157, 5.51, null, 0])
  expect(f.foods.find((r) => r[0] === 22000)).toEqual([22000, 'Œuf, cru', 140, 12.7, 0, 9.83])
})

test('constituant introuvable → erreur explicite', () =>
  expect(() => buildCiqualFile({ ...fixtures, const: '<TABLE></TABLE>' }, 'x')).toThrow(/Energie/))
