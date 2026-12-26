import type { DuelDay } from '../db/types'
import { dayName, duelTile } from './format'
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

  test('après la fin', () => {
    expect(tile('2028-01-02', heldDays('2027-12-30'))).toBe('365 pompes · terminé | 364 / 365 jours tenus | 66 430 pompes en tout')
  })

  test('la barre suit les pompes du jour, sans dépasser', () => {
    expect(duelTile({ pauses: [], days: feb14({ sets: [20] }) }, '2027-02-14').share).toBeCloseTo(20 / 45)
    expect(duelTile({ pauses: [], days: [] }, '2026-12-28').share).toBe(0)
  })
})
