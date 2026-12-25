import type { FootballInput } from './footballRepo'
import { daysPlayed, footballGains, footballProblem, footballProgress, seasonStats, weekBonusWon } from './football'
import { match, training } from './testFootball'

const xp = (list: Parameters<typeof footballGains>[0]) => list.map((f) => footballGains(list).get(f.id)!.xp)

describe('expérience', () => {
  test('100 par match ou entraînement, 10 par but et par passe décisive', () => {
    expect(xp([training(8), match(16, 3, 1, 1, 1), match(23, 0, 2)])).toEqual([100, 120, 100])
  })

  test('les 100 XP une fois par jour, dans l’ordre des départs ; les buts et les passes à chaque match', () => {
    const morning = match(12, 4, 0, 2, 1, { time: '10:00' })
    const evening = match(12, 1, 1, 1, 0, { time: '18:00' })
    expect(xp([evening, morning])).toEqual([10, 130])
    const { gains } = footballProgress([evening, morning])
    expect([gains.get(morning.id)!.counted, gains.get(evening.id)!.counted]).toEqual([true, false])
  })

  test('100 de plus quand l’objectif est atteint, une seule fois par semaine, en comptant les jours', () => {
    const same = [training(8), match(8, 1, 0, 0, 0, { time: '20:00' })]
    expect(xp(same)).toEqual([100, 0])
    const list = [...same, training(10), match(13, 2, 0)]
    expect(xp(list)).toEqual([100, 0, 200, 100])
    // Du lundi au dimanche.
    expect(xp([match(13, 1, 0), training(14)])).toEqual([100, 100])
    expect([weekBonusWon(list, '2026-12-13'), weekBonusWon(list, '2026-12-14'), weekBonusWon(same, '2026-12-08')]).toEqual([true, false, false])
  })

  test('chaque séance garde l’objectif du jour où elle a été notée', () => {
    expect(xp([training(8, { weeklyGoal: 3 }), training(9, { weeklyGoal: 3 }), training(10, { weeklyGoal: 1 })])).toEqual([100, 100, 200])
  })

  test('échelon, jour où il est atteint, matchs et entraînements ; une séance retirée fait redescendre', () => {
    const list = [training(8), training(10), match(13, 2, 0), training(15)]
    const { totalXp, rank, reachedAt, matches, trainings } = footballProgress(list)
    expect([totalXp, rank, matches, trainings]).toEqual([500, 2, 1, 3])
    expect(reachedAt.slice(1, 3)).toEqual([list[1], list[3]].map((f) => new Date(`${f.date}T${f.time}:00`).toISOString()))
    expect(footballProgress(list.slice(1)).rank).toBe(1)
    // Quinze divisions, à leurs propres paliers.
    expect(reachedAt).toHaveLength(15)
    expect(footballProgress([])).toMatchObject({ totalXp: 0, rank: 0, matches: 0, trainings: 0 })
  })
})

test('jours joués dans la semaine : deux séances le même jour n’en font qu’un', () => {
  const list = [training(7), match(7, 1, 0), match(13, 1, 0), training(14)]
  expect([daysPlayed(list, '2026-12-10'), daysPlayed(list, '2026-12-14'), daysPlayed(list, '2026-12-21')]).toEqual([2, 1, 0])
})

describe('saison', () => {
  const list = [match('2026-06-30', 5, 0, 3, 2), match('2026-07-01', 2, 1, 1, 0), match('2026-12-13', 2, 2, 0, 1), match('2027-06-30', 0, 1), match('2027-07-01', 1, 0, 1), training('2026-09-01')]

  test('du 1er juillet au 30 juin', () => {
    expect(seasonStats(list, '2026-12-17')).toEqual({ name: '2026-2027', matches: 3, wins: 1, goals: 1, assists: 1 })
    expect(seasonStats(list, '2027-06-30')).toMatchObject({ name: '2026-2027', matches: 3 })
    expect(seasonStats(list, '2026-06-30')).toEqual({ name: '2025-2026', matches: 1, wins: 1, goals: 3, assists: 2 })
  })

  test('le 1er juillet, elle repart de zéro', () => {
    expect(seasonStats(list.slice(0, 4), '2027-07-01')).toEqual({ name: '2027-2028', matches: 0, wins: 0, goals: 0, assists: 0 })
  })
})

describe('ce qui est refusé', () => {
  const now = new Date('2026-12-17T18:30:00')
  const problem = (more: Partial<FootballInput>) => footballProblem({ date: '2026-12-17', time: '15:00', minutes: 90, ...more }, now)?.replace(/\u00a0/g, ' ') ?? null
  const game = (us: number, them: number, goals = 0, assists = 0) => ({ match: { us, them, goals, assists } })

  test.each([
    ['entraînement', {}, null],
    ['remplaçant deux minutes', { minutes: 2, ...game(0, 0) }, null],
    ['tous les buts de l’équipe', game(3, 1, 2, 1), null],
    ['foot en salle', game(24, 19, 9, 6), null],
    ['quatre heures', { minutes: 240 }, null],
    ['zéro en trop', { minutes: 900 }, 'Le temps de jeu est limité à 240 min.'],
    ['score énorme', game(100, 0), 'Un score va jusqu’à 99.'],
    ['score énorme en face', game(1, 311), 'Un score va jusqu’à 99.'],
    ['trop de buts', game(1, 0, 11), 'Tes buts et tes passes dépassent les buts de ton équipe.'],
    ['but et passe sur le même but', game(1, 0, 1, 1), 'Tes buts et tes passes dépassent les buts de ton équipe.'],
    ['dans le futur', { time: '19:00' }, 'Le départ est dans le futur.'],
  ])('%s', (_, more, text) => expect(problem(more)).toBe(text))
})
