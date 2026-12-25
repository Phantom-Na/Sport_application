import { NBSP, keepNumber } from './text'

test('un nom ne se coupe pas avant son chiffre', () => {
  expect(['Régional 2', 'Ligue des champions', 'Pluton'].map(keepNumber)).toEqual([`Régional${NBSP}2`, 'Ligue des champions', 'Pluton'])
})
