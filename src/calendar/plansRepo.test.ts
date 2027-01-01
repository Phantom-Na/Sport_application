import { db } from '../db/db'
import type { Plan } from '../db/types'
import { resetDb } from '../test/resetDb'
import { addPlan, changePlan, removePlan, type PlanInput } from './plansRepo'
import { plan } from './testPlans'

beforeEach(resetDb)

/** Ce qui est gardé, du premier jour au dernier, sans les identifiants. */
const kept = async () => (await db.plans.orderBy('date').toArray()).map(({ id: _, ...rest }) => rest)
const thursdays = (extra: Partial<Plan> = {}) => plan(10, 'football', '19:00', { id: 'foot', weekly: true, ...extra })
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
    expect(rows[1]).toEqual(single)
  })
})

describe('chaque semaine, ce jour-là et les suivants', () => {
  test('supprimer la suite garde les jours d’avant', async () => {
    await db.plans.add(thursdays())
    await removePlan('foot', '2026-12-24', 'after')
    expect(await kept()).toMatchObject([{ date: '2026-12-10', weekly: true, until: '2026-12-23' }])
  })

  test('supprimer depuis le premier jour retire tout', async () => {
    await db.plans.add(thursdays())
    await removePlan('foot', '2026-12-10', 'after')
    expect(await kept()).toEqual([])
  })

  test('changer l’heure de la suite : les jours d’avant ne bougent pas, les jours retirés le restent', async () => {
    await db.plans.add(thursdays({ skipped: ['2026-12-17', '2026-12-31'] }))
    await changePlan('foot', '2026-12-24', 'after', INPUT)
    const rows = await kept()
    expect(rows[0]).toMatchObject({ date: '2026-12-10', time: '19:00', until: '2026-12-23' })
    expect(rows[1]).toEqual({ ...INPUT, skipped: ['2026-12-31'] })
  })

  test('passer du jeudi au vendredi décale aussi les jours retirés, même si la suite commence plus tard', async () => {
    await db.plans.add(thursdays({ skipped: ['2027-01-07'] }))
    await changePlan('foot', '2026-12-24', 'after', { ...INPUT, date: '2027-01-01' })
    expect((await kept())[1]).toEqual({ ...INPUT, date: '2027-01-01', skipped: ['2027-01-08'] })
  })

  test('ne plus répéter : ce jour-là reste seul, les suivants partent', async () => {
    await db.plans.add(thursdays())
    const { weekly: _, ...single } = INPUT
    await changePlan('foot', '2026-12-24', 'after', single)
    const rows = await kept()
    expect(rows[0]).toMatchObject({ until: '2026-12-23' })
    expect(rows[1]).toEqual(single)
  })

  test('une répétition déjà arrêtée garde sa fin, sauf si le nouveau jour vient après', async () => {
    await db.plans.add(thursdays({ until: '2026-12-30' }))
    await changePlan('foot', '2026-12-24', 'after', INPUT)
    expect((await kept())[1]).toMatchObject({ date: '2026-12-24', until: '2026-12-30' })
    const { id } = (await db.plans.get({ date: '2026-12-24' }))!
    await changePlan(id, '2026-12-24', 'after', { ...INPUT, date: '2027-01-02' })
    expect((await kept())[1]).toMatchObject({ date: '2027-01-02', until: '2027-01-02' })
  })
})

test('un entraînement supprimé entre-temps n’est ni changé ni recréé', async () => {
  await changePlan('parti', '2026-12-24', 'day', INPUT)
  await removePlan('parti', '2026-12-24', 'day')
  expect(await kept()).toEqual([])
})
