import { NBSP, keepTogether } from './text'

test('un nom ne se coupe pas avant son chiffre', () => {
  expect(['Régional 2', 'Ligue des champions', 'Pluton'].map(keepTogether)).toEqual([`Régional${NBSP}2`, 'Ligue des champions', 'Pluton'])
})

test('« Poisson-globe » ne se coupe pas à son tiret', () => {
  expect(keepTogether('Poisson-globe')).toBe('Poisson-\u2060globe')
})
