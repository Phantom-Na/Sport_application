import { db } from '../db/db'
import type { Plan } from '../db/types'
import { addDays } from '../lib/dates'
import { resetDb } from '../test/resetDb'
import { occursOn } from './calendar'
import { addPlan, changePlan, removePlan, type PlanInput, type Scope } from './plansRepo'
import { plan } from './testPlans'

beforeEach(resetDb)

/** Ce qui est gardé, du premier jour au dernier, sans les identifiants. */
const kept = async () => (await db.plans.orderBy('date').toArray()).map(({ id: _, ...rest }) => rest)
const thursdays = (extra: Partial<Plan> = {}) => plan(10, 'football', '19:00', { id: 'foot', weekly: true, ...extra })
const range = (first: string, count: number) => Array.from({ length: count }, (_, i) => addDays(first, i))
const INPUT: PlanInput = { sport: 'football', date: '2026-12-24', time: '20:00', minutes: 75, weekly: true }

test('ajouter un entraînement prévu', async () => {
  await addPlan(INPUT)
  expect(await kept()).toEqual([INPUT])
})

describe('prévu une seule fois', () => {
  const once = plan(24, 'course', '08:00', { id: 'once' })
  beforeEach(() => db.plans.add(once))

  test('le changer, même de jour et de sport', async () => {
    await changePlan('once', '2026-12-24', 'day', { ...INPUT, date: '2026-12-26' })
    expect(await kept()).toEqual([{ ...INPUT, date: '2026-12-26' }])
  })

  test('le supprimer', async () => {
    await removePlan('once', '2026-12-24', 'day')
    expect(await kept()).toEqual([])
  })
})

describe('chaque semaine, ce jour-là seulement', () => {
  const { weekly: _, ...single } = INPUT
  beforeEach(() => db.plans.add(thursdays({ skipped: ['2026-12-17'] })))

  test('supprimer un jour garde tous les autres', async () => {
    await removePlan('foot', '2026-12-24', 'day')
    expect(await kept()).toMatchObject([{ date: '2026-12-10', weekly: true, skipped: ['2026-12-17', '2026-12-24'] }])
  })

  test('changer un jour le détache de la répétition, qui continue', async () => {
    await changePlan('foot', '2026-12-24', 'day', INPUT)
    const rows = await kept()
    expect(rows).toMatchObject([{ date: '2026-12-10', time: '19:00', weekly: true, skipped: ['2026-12-17', '2026-12-24'] }, {}])
    expect(rows[1]).toMatchObject(single)
    expect(rows[1]).not.toHaveProperty('weekly')
  })
})

/** Ce que le calendrier montre du 7 décembre au 17 janvier : « 12-10 19:00 ». */
const shown = async () => {
  const plans = await db.plans.toArray()
  return range('2026-12-07', 42).flatMap((day) => plans.filter((p) => occursOn(p, day)).map((p) => `${day.slice(5)} ${p.time}`).sort())
}
/** L'entraînement affiché ce jour-là, changé ou supprimé comme depuis le calendrier. */
const at = async (day: string) => (await db.plans.toArray()).find((p) => occursOn(p, day))!.id
const change = async (day: string, scope: Scope, more: Partial<PlanInput>) => changePlan(await at(day), day, scope, { ...INPUT, date: day, ...more })
const remove = async (day: string, scope: Scope) => removePlan(await at(day), day, scope)

describe('chaque semaine, ce jour-là et les suivants', () => {
  beforeEach(() => db.plans.add(thursdays()))

  test('supprimer la suite garde les jours d’avant', async () => {
    await remove('2026-12-24', 'after')
    expect(await shown()).toEqual(['12-10 19:00', '12-17 19:00'])
  })

  test('supprimer depuis le premier jour retire tout', async () => {
    await remove('2026-12-10', 'after')
    expect(await kept()).toEqual([])
  })

  test('changer l’heure de la suite : les jours d’avant ne bougent pas, les jours retirés le restent', async () => {
    await remove('2026-12-17', 'day')
    await remove('2026-12-31', 'day')
    await change('2026-12-24', 'after', {})
    expect(await shown()).toEqual(['12-10 19:00', '12-24 20:00', '01-07 20:00', '01-14 20:00'])
  })

  test('passer du jeudi au vendredi décale aussi les jours retirés, même si la suite commence plus tard', async () => {
    await remove('2027-01-07', 'day')
    await change('2026-12-24', 'after', { date: '2027-01-01' })
    expect(await shown()).toEqual(['12-10 19:00', '12-17 19:00', '01-01 20:00', '01-15 20:00'])
  })

  test('du dimanche au lundi, c’est bien le lendemain du jour retiré qui saute', async () => {
    await db.plans.clear()
    await db.plans.add(plan(13, 'football', '19:00', { weekly: true }))
    await remove('2026-12-27', 'day')
    await change('2026-12-20', 'after', { date: '2026-12-21' })
    expect(await shown()).toEqual(['12-13 19:00', '12-21 20:00', '01-04 20:00', '01-11 20:00'])
  })

  test('le jour choisi est toujours prévu, même s’il avait été retiré', async () => {
    await remove('2026-12-24', 'day')
    await change('2026-12-17', 'after', { date: '2026-12-24' })
    expect(await shown()).toEqual(['12-10 19:00', '12-24 20:00', '12-31 20:00', '01-07 20:00', '01-14 20:00'])
  })

  test('avancer la suite d’une semaine ne double aucun jour', async () => {
    await change('2026-12-24', 'after', { date: '2026-12-16' })
    expect(await shown()).toEqual(['12-10 19:00', '12-16 20:00', '12-23 20:00', '12-30 20:00', '01-06 20:00', '01-13 20:00'])
  })

  test('ne plus répéter : ce jour-là reste seul, les suivants partent', async () => {
    await change('2026-12-24', 'after', { weekly: undefined })
    expect(await shown()).toEqual(['12-10 19:00', '12-17 19:00', '12-24 20:00'])
  })

  test('une suite supprimée ne revient pas quand on change le dernier jour', async () => {
    await remove('2026-12-31', 'after')
    await change('2026-12-24', 'after', { date: '2026-12-23' })
    expect(await shown()).toEqual(['12-10 19:00', '12-17 19:00', '12-23 20:00'])
    await change('2026-12-23', 'after', { date: '2027-01-02' })
    expect(await shown()).toEqual(['12-10 19:00', '12-17 19:00', '01-02 20:00'])
  })

  test('supprimer la suite emporte aussi les jours changés depuis, seuls ou avec leurs suivants', async () => {
    await change('2026-12-31', 'after', { time: '20:00' })
    await change('2026-12-24', 'day', { date: '2026-12-23', time: '21:00' })
    await change('2027-01-14', 'day', { time: '08:00' })
    expect(await shown()).toEqual(['12-10 19:00', '12-17 19:00', '12-23 21:00', '12-31 20:00', '01-07 20:00', '01-14 08:00'])
    await remove('2026-12-17', 'after')
    expect(await shown()).toEqual(['12-10 19:00'])
  })

  test('changer la suite emporte aussi celle d’après ; un jour changé seul garde son heure', async () => {
    await change('2027-01-07', 'after', { date: '2027-01-08', time: '20:00' })
    await change('2026-12-31', 'day', { date: '2026-12-30', time: '21:00' })
    await change('2026-12-17', 'after', { time: '18:00' })
    expect(await shown()).toEqual(['12-10 19:00', '12-17 18:00', '12-24 18:00', '12-30 21:00', '01-07 18:00', '01-14 18:00'])
  })

  test('une autre répétition du même sport n’est pas touchée', async () => {
    await db.plans.add(plan(8, 'football', '10:00', { weekly: true }))
    await remove('2026-12-17', 'after')
    expect(await shown()).toEqual(['12-08 10:00', '12-10 19:00', '12-15 10:00', '12-22 10:00', '12-29 10:00', '01-05 10:00', '01-12 10:00'])
  })
})

test('un entraînement supprimé entre-temps n’est ni changé ni recréé', async () => {
  await changePlan('parti', '2026-12-24', 'day', INPUT)
  await removePlan('parti', '2026-12-24', 'day')
  expect(await kept()).toEqual([])
})
