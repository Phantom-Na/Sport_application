import type { DuelDay } from '../db/types'
import { addDays } from '../lib/dates'
import { DUEL_DAYS, DUEL_START, DUEL_TOTAL, countOf, duelDay, duelEnd, duelStats, isHeld, missing, neighbour, yearMonths } from './duel'
import { heldDay, heldDays } from './testDuel'

const pause = (from: string, to?: string) => (to ? { from, to } : { from })

describe('le numéro du jour', () => {
  test.each([
    ['2026-12-31', 'before'],
    ['2027-01-01', 1],
    ['2027-02-14', 45],
    ['2027-03-31', 90],
    ['2027-06-30', 181],
    ['2027-09-30', 273],
    ['2027-12-31', 365],
    ['2028-01-01', 'over'],
  ])('sans pause, %s : %s', (date, expected) => expect(duelDay(date, [])).toBe(expected))

  test('le total de l’année est celui du contrat', () => {
    expect([DUEL_START, DUEL_DAYS, DUEL_TOTAL]).toEqual(['2027-01-01', 365, 66795])
  })

  test('une pause en cours arrête tout, dès son premier jour', () => {
    const pauses = [pause('2027-02-14')]
    expect(duelDay('2027-02-13', pauses)).toBe(44)
    expect(duelDay('2027-02-14', pauses)).toBe('paused')
    expect(duelDay('2027-08-01', pauses)).toBe('paused')
  })

  test('à la reprise, on repart au numéro où l’on s’est arrêté', () => {
    const pauses = [pause('2027-02-14', '2027-02-20')]
    expect(duelDay('2027-02-19', pauses)).toBe('paused')
    expect(duelDay('2027-02-20', pauses)).toBe(45)
    expect(duelDay('2027-02-21', pauses)).toBe(46)
  })

  test('les pauses s’ajoutent, même l’une contre l’autre, et la fin recule d’autant', () => {
    const pauses = [pause('2027-02-14', '2027-02-20'), pause('2027-02-20', '2027-02-21'), pause('2027-12-31', '2028-01-05')]
    expect(duelDay('2027-02-21', pauses)).toBe(45)
    expect(duelDay('2028-01-05', pauses)).toBe(358)
    expect(duelEnd(pauses)).toBe('2028-01-12')
    expect(duelDay('2028-01-12', pauses)).toBe(365)
    expect(duelDay('2028-01-13', pauses)).toBe('over')
  })

  test('sans pause, la fin est le 31 décembre ; une pause en cours ne la fixe pas encore', () => {
    expect(duelEnd([])).toBe('2027-12-31')
    expect(duelEnd([pause('2027-02-14')])).toBe('2027-12-31')
  })

  test('une pause restée après la fin (une plus ancienne a été supprimée) ne rouvre pas le défi', () => {
    const pauses = [pause('2028-01-03', '2028-01-08')]
    expect(duelEnd(pauses)).toBe('2027-12-31')
    expect(duelDay('2028-01-04', pauses)).toBe('over')
    expect(duelDay('2028-01-04', [pause('2028-01-03')])).toBe('over')
  })
})

describe('une journée', () => {
  test('tenue : toutes les pompes et sa vidéo envoyée', () => {
    expect(countOf(undefined)).toBe(0)
    expect(countOf({ date: '2027-02-14', sets: [10, 10, 5] })).toBe(25)
    expect(isHeld(heldDay('2027-02-14'), 45)).toBe(true)
    expect(isHeld({ date: '2027-02-14', sets: [45] }, 45)).toBe(false)
    expect(isHeld({ date: '2027-02-14', sets: [44], videoSent: true }, 45)).toBe(false)
    expect(isHeld(undefined, 1)).toBe(false)
  })

  test('ce qui manque, dans l’ordre de la page', () => {
    expect(missing(undefined, 45)).toEqual(['pushUps', 'videoSent', 'videoReceived'])
    expect(missing({ date: '2027-02-14', sets: [45], videoReceived: true }, 45)).toEqual(['videoSent'])
    expect(missing({ ...heldDay('2027-02-14'), videoReceived: true }, 45)).toEqual([])
  })
})

describe('le bilan', () => {
  test('45e jour en cours : 44 jours tenus, 45 vidéos reçues, 1 010 pompes', () => {
    const days = [...heldDays('2027-02-13'), { date: '2027-02-14', sets: [10, 10], videoReceived: true }]
    expect(duelStats({ pauses: [], days }, '2027-02-14')).toEqual({ mine: 44, theirs: 45, total: 1010, toCheck: [] })
  })

  test('les jours passés où il manque quelque chose sont à vérifier, le plus ancien d’abord ; aujourd’hui jamais', () => {
    const days = heldDays('2027-01-05').filter((d) => d.date !== '2027-01-02')
    days[2] = { ...days[2], videoReceived: false } // le 4
    const stats = duelStats({ pauses: [], days }, '2027-01-06')
    expect(stats.toCheck).toEqual(['2027-01-02', '2027-01-04'])
    expect([stats.mine, stats.theirs]).toEqual([4, 3])
  })

  test('un jour de pause ne compte pas : ses pompes attendent, sans être perdues', () => {
    const days = [...heldDays('2027-02-13'), { date: '2027-02-14', sets: [20], videoReceived: true }]
    const pauses = [pause('2027-02-14')]
    expect(duelStats({ pauses, days }, '2027-02-16')).toEqual({ mine: 44, theirs: 44, total: 990, toCheck: [] })
  })

  test('une pause ajoutée après coup baisse les numéros : jamais plus de pompes que le numéro du jour', () => {
    const days = heldDays('2027-01-03')
    expect(duelStats({ pauses: [pause('2027-01-02', '2027-01-03')], days }, '2027-01-03')).toMatchObject({ mine: 2, total: 3 })
  })

  test('avant le départ : rien ; après la fin : l’année entière, sans compter les jours d’après', () => {
    expect(duelStats({ pauses: [], days: [] }, '2026-12-28')).toEqual({ mine: 0, theirs: 0, total: 0, toCheck: [] })
    const days = [...heldDays('2027-12-31'), heldDay('2028-01-02')]
    expect(duelStats({ pauses: [], days }, '2028-02-01')).toEqual({ mine: 365, theirs: 365, total: DUEL_TOTAL, toCheck: [] })
  })
})

describe('d’un jour à l’autre', () => {
  const pauses = [pause('2027-02-14', '2027-02-20')]
  test('saute les jours de pause', () => {
    expect(neighbour('2027-02-20', -1, pauses, '2027-02-25')).toBe('2027-02-13')
    expect(neighbour('2027-02-13', 1, pauses, '2027-02-25')).toBe('2027-02-20')
  })
  test('s’arrête au départ, à aujourd’hui et à la fin', () => {
    expect(neighbour('2027-01-01', -1, [], '2027-02-25')).toBeUndefined()
    expect(neighbour('2027-02-25', 1, [], '2027-02-25')).toBeUndefined()
    expect(neighbour('2027-12-31', 1, [], '2028-03-01')).toBeUndefined()
    expect(neighbour('2027-02-13', 1, [pause('2027-02-14')], '2027-02-25')).toBeUndefined()
  })
})

describe('les carrés de l’année', () => {
  const states = (months: ReturnType<typeof yearMonths>) => Object.fromEntries(months.flatMap((m) => m.cells.map((c) => [c.date, c.state])))

  test('douze mois, chacun calé sur son premier jour de semaine', () => {
    const months = yearMonths({ pauses: [], days: [] }, '2027-02-14')
    expect(months.map((m) => m.name)).toEqual(['Janv.', 'Févr.', 'Mars', 'Avril', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'])
    expect(months.map((m) => m.cells.length)).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])
    expect(months.slice(0, 3).map((m) => m.offset)).toEqual([4, 0, 0])
  })

  test('les deux vidéos, il manque les miennes, pause, à venir', () => {
    const days = heldDays('2027-01-04').filter((d) => d.date !== '2027-01-03')
    const cells = states(yearMonths({ pauses: [pause('2027-01-05', '2027-01-07')], days }, '2027-01-08'))
    expect(['01', '03', '04', '05', '06', '07', '08', '09'].map((d) => cells[`2027-01-${d}`])).toEqual(['both', 'missing', 'both', 'paused', 'paused', 'missing', 'next', 'next'])
  })

  test('ma journée est complète et la vidéo de l’autre se fait attendre : « sent », hier comme aujourd’hui', () => {
    const days = heldDays('2027-01-04').map((d) => (d.date === '2027-01-01' ? d : { ...d, videoReceived: false }))
    days[2] = { ...days[2], videoSent: false, videoReceived: true }
    const cells = states(yearMonths({ pauses: [], days }, '2027-01-04'))
    expect(['01', '02', '03', '04'].map((d) => cells[`2027-01-${d}`])).toEqual(['both', 'sent', 'missing', 'sent'])
  })

  test('aujourd’hui n’est jamais « il manque » : à venir, puis envoyé, puis les deux', () => {
    const today = (day: Partial<DuelDay>) => states(yearMonths({ pauses: [], days: [{ date: '2027-01-02', sets: [], ...day }] }, '2027-01-02'))['2027-01-02']
    expect(today({ videoReceived: true })).toBe('next')
    expect(today({ sets: [2] })).toBe('next')
    expect(today({ sets: [2], videoSent: true })).toBe('sent')
    expect(today({ sets: [2], videoSent: true, videoReceived: true })).toBe('both')
  })

  test('la fin repoussée ajoute les jours et les mois de 2028', () => {
    const months = yearMonths({ pauses: [pause('2027-02-14', '2027-02-20')], days: [] }, '2027-03-01')
    expect(months).toHaveLength(13)
    expect(months[12]).toMatchObject({ name: 'Janv. 2028', offset: 5 })
    expect(months[12].cells.map((c) => c.date)).toEqual(Array.from({ length: 6 }, (_, i) => addDays('2028-01-01', i)))
  })

  test('pause en cours : les jours d’après aujourd’hui restent à venir, comme si l’on reprenait demain', () => {
    const cells = states(yearMonths({ pauses: [pause('2027-02-14')], days: [] }, '2027-02-16'))
    expect(['14', '16', '17'].map((d) => cells[`2027-02-${d}`])).toEqual(['paused', 'paused', 'next'])
    expect(cells['2028-01-03']).toBe('next')
    expect(cells['2028-01-04']).toBeUndefined()
  })
})
