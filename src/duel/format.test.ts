import type { DuelDay } from '../db/types'
import { dayName, duelTile, monthName, ofRival, pauseText } from './format'
import { heldDay, heldDays } from './testDuel'

const plain = (text: string) => text.replace(/\u00a0/g, ' ')
/** La tuile en une ligne : « niveau | nombre et suite | détail ». */
const tile = (today: string, days: DuelDay[] = [], pauses: { from: string; to?: string }[] = []) => {
  const { level, done, rest, detail } = duelTile({ pauses, days }, today)
  return plain(`${level} | ${done}${rest} | ${detail}`)
}
const feb14 = (more: Partial<DuelDay>) => [...heldDays('2027-02-13'), { date: '2027-02-14', sets: [], ...more }]

test('le nom d’un jour, avec l’année quand ce n’est pas celle d’aujourd’hui', () => {
  expect(dayName('2027-02-14', '2027-02-20')).toBe('dimanche 14 février')
  expect(dayName('2027-01-01', '2026-12-28')).toBe('vendredi 1er janvier 2027')
})

test.each([
  ['Sam', 'de Sam'], ['Élie', 'd’Élie'], ['Yann', 'de Yann'], ['Yves', 'd’Yves'], ['Hélène', 'd’Hélène'], ['Hugo', 'd’Hugo'], ['Hassan', 'de Hassan'], [undefined, 'de l’autre'],
])('la vidéo de l’autre : %s → %s', (rival, text) => expect(ofRival(rival)).toBe(text))

test('le nom d’un mois, avec l’année seulement après 2027', () => {
  expect(monthName('2027-01-01')).toBe('Janvier')
  expect(monthName('2027-08-31')).toBe('Août')
  expect(plain(monthName('2028-01-01'))).toBe('Janvier 2028')
})

test('une pause sur deux mois dit les deux mois', () => {
  expect(plain(pauseText({ from: '2027-02-28', to: '2027-03-04' }, '2027-03-10'))).toBe('Du 28 février au 3 mars')
  expect(plain(pauseText({ from: '2027-02-02', to: '2027-02-08' }, '2027-03-10'))).toBe('Du 2 au 7 février')
})

describe('la tuile du défi', () => {
  test('avant le départ', () => {
    expect(tile('2026-12-27')).toBe('365 pompes · dès le 1er janvier | 5 jours avant le départ | Première pompe le vendredi 1er janvier')
    expect(tile('2026-12-31')).toContain('| 1 jour avant le départ |')
  })

  test('le premier jour, au singulier', () => {
    expect(tile('2027-01-01')).toBe('365 pompes · jour 1 sur 365 | 0 / 1 pompe aujourd’hui | Encore 1 pompe et ta vidéo avant 23 h 59')
  })

  test('ce qui reste à faire aujourd’hui', () => {
    expect(tile('2027-02-14', feb14({ sets: [20] }))).toBe('365 pompes · jour 45 sur 365 | 20 / 45 pompes aujourd’hui | Encore 25 pompes et ta vidéo avant 23 h 59')
    expect(tile('2027-02-14', feb14({ sets: [20], videoSent: true }))).toContain('| Encore 25 pompes avant 23 h 59')
    expect(tile('2027-02-14', feb14({ sets: [45] }))).toContain('45 / 45 pompes aujourd’hui | Plus que ta vidéo, avant 23 h 59')
  })

  test('journée tenue : le nombre de demain, sauf le dernier jour', () => {
    expect(tile('2027-02-14', heldDays('2027-02-14'))).toContain('| Journée tenue. Demain : 46 pompes')
    expect(tile('2027-12-31', [heldDay('2027-12-31')])).toContain('| Journée tenue. C’était la dernière !')
  })

  test('en pause : le nombre qui attend', () => {
    expect(tile('2027-02-16', heldDays('2027-02-13'), [{ from: '2027-02-14' }])).toBe('365 pompes · en pause | 45 pompes à la reprise | En pause depuis le 14 février')
  })

  test('une pause ajoutée après coup baisse le numéro : jamais 45 pompes sur 44', () => {
    expect(tile('2027-02-14', heldDays('2027-02-14'), [{ from: '2027-02-10', to: '2027-02-11' }])).toContain('| 44 / 44 pompes aujourd’hui |')
  })

  test('après la fin', () => {
    expect(tile('2028-01-02', heldDays('2027-12-30'))).toBe('365 pompes · terminé | 364 / 365 jours tenus | 66 430 pompes en tout')
  })

  test('la barre suit les pompes du jour, sans dépasser', () => {
    expect(duelTile({ pauses: [], days: feb14({ sets: [20] }) }, '2027-02-14').share).toBeCloseTo(20 / 45)
    expect(duelTile({ pauses: [], days: [] }, '2026-12-28').share).toBe(0)
  })
})
