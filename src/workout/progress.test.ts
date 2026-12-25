import { computeProgress, rankOf, recordFlags, weekDays, weekKey, weekSessions, isBetter } from './progress'
import { run } from '../running/testRuns'
import { at, kg, w } from './testWorkouts'

test('seuils des échelons', () => {
  expect(rankOf(0)).toBe(0)
  expect(rankOf(399)).toBe(0)
  expect(rankOf(400)).toBe(1)
  expect(rankOf(5500)).toBe(6)
  expect(rankOf(99999)).toBe(11)
})

test('séance terminée +100 ; incomplète 0 ; deuxième terminée le même jour 0 (records comptés)', () => {
  const a = w(7, 'terminee', [['bench', [kg(60, 10)]]])
  const b = w(8, 'incomplete', [['bench', [kg(60, 10)]]])
  const c = w(9, 'terminee', [['bench', [kg(60, 10)]]], 3, 10)
  const d = w(9, 'terminee', [['bench', [kg(62.5, 10)]]], 3, 19)
  const p = computeProgress([d, c, b, a], [])
  expect(p.gains.get(a.id)).toMatchObject({ counted: true, xp: 100 })
  expect(p.gains.get(b.id)).toMatchObject({ counted: false, xp: 0 })
  expect(p.gains.get(c.id)).toMatchObject({ counted: true, xp: 100 })
  expect(p.gains.get(d.id)).toMatchObject({ counted: false, xp: 10 })
  expect(p.gains.get(d.id)!.records).toEqual([{ exerciseId: 'bench', name: 'bench', set: kg(62.5, 10) }])
  expect(p.totalXp).toBe(210)
  expect(p.sessions).toBe(3)
  expect(p.records).toBe(1)
})

test('isBetter suit la règle « plus lourd, ou plus de répétitions à ton poids record »', () => {
  expect(isBetter('poids', kg(62.5, 10), kg(60, 10))).toBe(true)
  expect(isBetter('poids', kg(60, 10), kg(60, 9))).toBe(true)
  expect(isBetter('poids', kg(40, 15), kg(60, 10))).toBe(false)
  expect(isBetter('poids', kg(60, 10), kg(60, 10))).toBe(false)
  expect(isBetter('reps', { reps: 12, at: '' }, { reps: 11, at: '' })).toBe(true)
  expect(isBetter('duree', { seconds: 30, at: '' }, { seconds: 35, at: '' })).toBe(false)
  expect(isBetter('poids', kg(20, 5), undefined)).toBe(true)
})

test('record : 62,5×10 après 60×10 et 60×10 après 60×9 ; jamais 40×15 après 60×10 ; rien la première fois ; un seul par exercice et par séance', () => {
  const first = w(7, 'terminee', [['bench', [kg(60, 9)]], ['curl', [kg(10, 10)]]])
  const second = w(8, 'terminee', [['bench', [kg(60, 10)]], ['curl', [kg(10, 10)]]])
  const third = w(9, 'terminee', [['bench', [kg(62.5, 10), kg(65, 8), kg(40, 15)]]])
  const fourth = w(10, 'terminee', [['bench', [kg(40, 15)]]])
  const p = computeProgress([first, second, third, fourth], [])
  expect(p.gains.get(first.id)!.records).toEqual([])
  expect(p.gains.get(second.id)!.records.map((r) => r.set)).toEqual([kg(60, 10)])
  expect(p.gains.get(third.id)!.records).toEqual([{ exerciseId: 'bench', name: 'bench', set: kg(65, 8) }])
  expect(p.gains.get(third.id)!.xp).toBe(210) // séance + semaine + un seul record
  expect(p.gains.get(fourth.id)!.records).toEqual([])
})

test('les séries des séances incomplètes comptent pour la meilleure série', () => {
  const a = w(7, 'incomplete', [['bench', [kg(70, 5)]]])
  const b = w(8, 'terminee', [['bench', [kg(65, 10)]]])
  expect(computeProgress([a, b], []).gains.get(b.id)!.records).toEqual([])
})

test('un exercice changé de mode repart sans record', () => {
  const a = w(7, 'terminee', [['plank', [{ seconds: 60, at: '' }], 'duree']])
  const b = w(8, 'terminee', [['plank', [{ reps: 5, at: '' }], 'reps']])
  expect(computeProgress([a, b], []).gains.get(b.id)!.records).toEqual([])
})

test("bonus de semaine +100 à la 3e séance comptée, une seule fois ; objectif lu dans la séance qui l'atteint", () => {
  const list = [w(7, 'terminee'), w(8, 'terminee'), w(9, 'terminee'), w(10, 'terminee')]
  const p = computeProgress(list, [])
  expect(list.map((x) => p.gains.get(x.id)!.weekBonus)).toEqual([false, false, true, false])
  expect(p.gains.get(list[2].id)!.xp).toBe(200)
  const goal2 = [w(14, 'terminee', undefined, 3), w(15, 'terminee', undefined, 2)]
  const q = computeProgress(goal2, [])
  expect(q.gains.get(goal2[1].id)!.weekBonus).toBe(true)
})

test('une séance incomplète ne compte pas pour la semaine', () => {
  const list = [w(7, 'terminee'), w(8, 'incomplete'), w(9, 'terminee')]
  const p = computeProgress(list, [])
  expect(list.some((x) => p.gains.get(x.id)!.weekBonus)).toBe(false)
  expect(weekSessions(list, new Date(2026, 11, 10, 12))).toBe(2)
})

test('dimanche 23:30 et lundi 00:10 locaux → semaines différentes', () => {
  expect(weekKey(at(13, 23, 30))).toBe('2026-12-07')
  expect(weekKey(at(14, 0, 10))).toBe('2026-12-14')
  const list = [w(11, 'terminee'), w(12, 'terminee'), w(14, 'terminee', undefined, 3, 1)]
  const p = computeProgress(list, [])
  expect(list.some((x) => p.gains.get(x.id)!.weekBonus)).toBe(false)
  expect(weekSessions(list, new Date(2026, 11, 13, 23, 30))).toBe(2)
  expect(weekSessions(list, new Date(2026, 11, 14, 12))).toBe(1)
})

test('reachedAt : la date de la séance qui fait passer 400 XP est celle de Pluton', () => {
  const list = [w(7, 'terminee'), w(8, 'terminee'), w(9, 'terminee'), w(10, 'terminee')]
  const p = computeProgress(list, [])
  expect(p.totalXp).toBe(500)
  expect(p.rank).toBe(1)
  expect(p.reachedAt[0]).toBeNull()
  expect(p.reachedAt[1]).toBe(list[2].endedAt)
  expect(p.reachedAt[2]).toBeNull()
})

test('modèle supprimé : XP inchangée, séance en cours ignorée', () => {
  const list = [w(7, 'terminee', undefined, 3, 18, 'supprime'), w(8, 'en-cours', [['bench', [kg(100, 10)]]])]
  const p = computeProgress(list, [])
  expect(p.totalXp).toBe(100)
  expect(p.gains.size).toBe(1)
})

test('pastille Record : séries qui battent la meilleure série courante, rien sans historique', () => {
  expect(recordFlags('poids', [], [kg(100, 10)])).toEqual([false])
  expect(recordFlags('poids', [kg(60, 9), kg(60, 10)], [kg(62.5, 10), kg(60, 10), kg(65, 6)])).toEqual([true, false, true])
})

test('weekDays : du lundi au dimanche, jours comptés et aujourd’hui', () => {
  // 7 : deux séances, un seul jour ; 8 : incomplète ; 6 : la semaine d'avant.
  const list = [w(6, 'terminee'), w(7, 'terminee', undefined, 3, 10), w(7, 'terminee', undefined, 3, 19), w(8, 'incomplete'), w(9, 'terminee')]
  const days = weekDays(list, new Date(2026, 11, 13, 23, 30))
  expect(days.map((d) => d.key)).toEqual([7, 8, 9, 10, 11, 12, 13].map((d) => `2026-12-${String(d).padStart(2, '0')}`))
  expect(days.filter((d) => d.counted).map((d) => d.key)).toEqual(['2026-12-07', '2026-12-09'])
  expect(days.filter((d) => d.today).map((d) => d.key)).toEqual(['2026-12-13'])
  expect(weekSessions(list, new Date(2026, 11, 13, 23, 30))).toBe(2)
})

describe('avec des courses à pied', () => {
  test('l’XP des séances et des courses s’additionne, dans l’ordre réel', () => {
    // Lundi 7 et mardi 8 : une séance à 18 h chaque jour ; mardi matin et mercredi : une course.
    const [a, b] = [w(7, 'terminee'), w(8, 'terminee')]
    const [c, d] = [run(8, 5, 1700, { time: '07:00' }), run(9, 6, 2000)]
    const p = computeProgress([b, a], [d, c])
    expect(p.totalXp).toBe(100 + 100 + 100 + 120)
    expect(p).toMatchObject({ sessions: 2, runs: 2, records: 2, rank: 1 })
    expect(p.runGains.get(d.id)?.xp).toBe(120)
    expect(p.reachedAt[1]).toBe(new Date(2026, 11, 9, 17, 43, 20).toISOString())
  })

  test('une séance finie après une course peut faire monter l’échelon', () => {
    const runs = [run(7, 5, 1700), run(8, 5, 1700), run(9, 5, 1700)]
    const last = w(10, 'terminee')
    expect(computeProgress([last], runs).reachedAt[1]).toBe(last.endedAt)
  })

  test('le même jour, une course et une séance rapportent chacune leurs 100 XP', () => {
    const [a, c] = [w(7, 'terminee'), run(7, 5, 1700)]
    const p = computeProgress([a], [c])
    expect(p.gains.get(a.id)?.counted).toBe(true)
    expect(p.runGains.get(c.id)?.counted).toBe(true)
    expect(p.totalXp).toBe(200)
  })
})
