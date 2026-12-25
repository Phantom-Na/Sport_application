import { RANK_NAMES, levelsOf, sportOf, type Sport } from './ranks'

test.each(Object.keys(RANK_NAMES) as Sport[])('%s : un palier par échelon, des noms tous différents', (sport) => {
  expect(RANK_NAMES[sport]).toHaveLength(levelsOf(sport).length)
  expect(new Set(RANK_NAMES[sport]).size).toBe(RANK_NAMES[sport].length)
})

test('le sport d’une adresse ; la musculation si elle ne dit rien ou n’importe quoi', () => {
  expect([null, 'natation', 'football', 'toString', 'velo'].map(sportOf)).toEqual(['musculation', 'natation', 'football', 'musculation', 'musculation'])
})
