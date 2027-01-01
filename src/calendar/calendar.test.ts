import { ride } from '../cycling/testRides'
import type { Plan, Workout } from '../db/types'
import { match, training } from '../football/testFootball'
import { run } from '../running/testRuns'
import { swim } from '../swimming/testSwims'
import { at, w } from '../workout/testWorkouts'
import { HOUR_PX, blocksOf, firstDate, hoursOf, itemsBetween, totals, upcoming, type CalendarData, type Item } from './calendar'
import { plan } from './testPlans'

const TODAY = '2026-12-10' // un jeudi
const data = (more: Partial<CalendarData> = {}): CalendarData => ({ workouts: [], runs: [], rides: [], swims: [], football: [], plans: [], ...more })
const strength = (day: number, startedAt: string, endedAt: string, more: Partial<Workout> = {}): Workout => ({ ...w(day, 'terminee'), name: 'Dos', startedAt, endedAt, ...more })
const on = (d: CalendarData, date: string) => itemsBetween(d, date, date, TODAY)
const brief = (items: Item[]) => items.map(({ date, sport, state }) => `${date.slice(5)} ${sport} ${state}`)
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')

describe('les séances faites', () => {
  test('chaque sport avec son début, sa durée et ce qu’il note, dans l’ordre du jour', () => {
    const d = data({
      workouts: [strength(8, at(8, 12, 10), at(8, 13, 15))],
      runs: [run(8, 6.2, 2100, { time: '18:30' })],
      rides: [ride(8, 42.5, 5400, undefined, { time: '07:00' })],
      swims: [swim(8, 1800, 2700, { time: '16:00' })],
      football: [match(8, 3, 1, 0, 0, { time: '20:00' }), training(8, { time: '10:00' })],
    })
    expect(on(d, '2026-12-08').map((i) => [i.sport, i.from, i.minutes, plain(i.detail), i.state])).toEqual([
      ['velo', 420, 90, '42,5 km', 'done'],
      ['football', 600, 75, 'Entraînement', 'done'],
      ['musculation', 730, 65, 'Dos', 'done'],
      ['natation', 960, 45, '1 800 m', 'done'],
      ['course', 1110, 35, '6,2 km', 'done'],
      ['football', 1200, 90, 'Match gagné 3 – 1', 'done'],
    ])
  })

  test('une séance de musculation est au jour où elle commence, même terminée après minuit : elle remplit ce qui était prévu', () => {
    const d = data({ workouts: [strength(8, at(8, 23, 30), at(9, 0, 20))], plans: [plan(8, 'musculation', '23:00')] })
    expect(on(d, '2026-12-08')).toMatchObject([{ state: 'done', from: 1410, minutes: 50 }])
    expect(on(d, '2026-12-09')).toEqual([])
  })

  test('une séance en cours n’est pas encore faite ; une séance arrêtée en route l’est', () => {
    const d = data({ workouts: [w(10, 'en-cours'), strength(8, at(8, 18), at(8, 18, 20), { status: 'incomplete' })] })
    expect(on(d, TODAY)).toEqual([])
    expect(on(d, '2026-12-08')).toMatchObject([{ minutes: 20 }])
  })
})

describe('les entraînements prévus', () => {
  const thursdays = plan(3, 'football', '19:00', { weekly: true })

  test('chaque semaine à partir du premier jour, sans les jours retirés ni ceux d’après la fin', () => {
    const days = (p: Plan) => itemsBetween(data({ plans: [p] }), '2026-11-20', '2027-01-15', '2026-11-01').map((i) => i.date.slice(5))
    expect(days(thursdays)).toEqual(['12-03', '12-10', '12-17', '12-24', '12-31', '01-07', '01-14'])
    expect(days({ ...thursdays, skipped: ['2026-12-17'], until: '2026-12-31' })).toEqual(['12-03', '12-10', '12-24', '12-31'])
    expect(days(plan(4, 'velo'))).toEqual(['12-04'])
  })

  test('à venir aujourd’hui compris, « pas fait » les jours passés', () => {
    expect(brief(itemsBetween(data({ plans: [thursdays] }), '2026-12-01', '2026-12-20', TODAY))).toEqual([
      '12-03 football missed', '12-10 football planned', '12-17 football planned',
    ])
  })

  test('une séance du même sport ce jour-là prend la place de celle qui était prévue', () => {
    const d = data({ plans: [thursdays, plan(3, 'course')], football: [training(3)] })
    expect(brief(on(d, '2026-12-03'))).toEqual(['12-03 football done', '12-03 course missed'])
  })

  test('deux séances du même sport prévues : la plus proche de l’heure est prise, l’autre reste', () => {
    const d = data({ plans: [plan(10, 'course', '08:00'), plan(10, 'course', '18:00')], runs: [run(10, 5, 1800, { time: '17:30' })] })
    expect(on(d, TODAY).map((i) => [i.state, i.from])).toEqual([['planned', 480], ['done', 1050]])
  })
})

test('les totaux comptent les séances faites, leur durée et celles qui restent prévues', () => {
  const d = data({ runs: [run(8, 5, 1800), run(9, 5, 2400)], plans: [plan(9, 'velo'), plan(10, 'velo'), plan(12, 'natation')] })
  expect(totals(itemsBetween(d, '2026-12-07', '2026-12-13', TODAY))).toEqual({ done: 2, minutes: 70, planned: 2 })
})

describe('à venir', () => {
  test('ce qui se répète quatre semaines à l’avance, ce qui est prévu une fois même bien plus tard', () => {
    const d = data({ plans: [plan(3, 'football', '19:00', { weekly: true }), plan('2027-03-20', 'velo'), plan(9, 'course')] })
    expect(brief(upcoming(d, TODAY))).toEqual([
      '12-10 football planned', '12-17 football planned', '12-24 football planned', '12-31 football planned', '03-20 velo planned',
    ])
  })

  test('une séance prévue aujourd’hui et déjà faite n’y est plus', () => {
    expect(upcoming(data({ plans: [plan(10, 'course')], runs: [run(10, 5, 1800)] }), TODAY)).toEqual([])
  })
})

test('le premier jour du calendrier est celui de la plus ancienne séance, faite ou prévue', () => {
  expect(firstDate(data(), TODAY)).toBe(TODAY)
  expect(firstDate(data({ runs: [run(5, 5, 1800)], plans: [plan(3, 'velo'), plan(20, 'velo')] }), TODAY)).toBe('2026-12-03')
})

describe('la semaine heure par heure', () => {
  const item = (from: number, minutes: number): Item => ({ id: `${from}`, sport: 'course', date: TODAY, from, minutes, state: 'done', detail: '' })

  test('de 8 h à 21 h, plus large si une séance déborde, jamais au-delà de la journée', () => {
    expect(hoursOf([])).toEqual([8, 21])
    expect(hoursOf([item(600, 60)])).toEqual([8, 21])
    expect(hoursOf([item(390, 60), item(1230, 45)])).toEqual([6, 22])
    expect(hoursOf([item(10, 50), item(1420, 90)])).toEqual([0, 24])
  })

  test('un bloc est à son heure et à la hauteur de sa durée, assez haut pour son dessin, sans sortir du jour', () => {
    expect(blocksOf([item(600, 90)], [8, 21])).toMatchObject([{ top: 2 * HOUR_PX, height: 1.5 * HOUR_PX, lane: 0, lanes: 1 }])
    const [short] = blocksOf([item(1435, 5)], [8, 24])
    expect(short.height).toBeGreaterThanOrEqual(20)
    expect(short.top + short.height).toBe(16 * HOUR_PX)
    expect(blocksOf([item(1380, 120)], [8, 24])).toMatchObject([{ top: 15 * HOUR_PX, height: HOUR_PX }])
  })

  test('deux séances en même temps sont côte à côte, la suivante reprend toute la largeur', () => {
    const lanes = blocksOf([item(600, 60), item(630, 60), item(780, 60)], [8, 21]).map(({ lane, lanes }) => [lane, lanes])
    expect(lanes).toEqual([[0, 2], [1, 2], [0, 1]])
  })
})
