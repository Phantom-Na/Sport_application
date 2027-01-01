import { db } from '../db/db'
import type { Plan } from '../db/types'
import { addDays, daysBetween } from '../lib/dates'
import { newId } from '../lib/newId'
import { occursOn } from './calendar'

export type PlanInput = Omit<Plan, 'id' | 'until' | 'skipped' | 'series'>
/** Dans une répétition : seulement ce jour-là, ou lui et tous les suivants. */
export type Scope = 'day' | 'after'

export async function addPlan(input: PlanInput): Promise<void> {
  await db.plans.add({ id: newId(), ...input })
}

const seriesOf = (plan: Plan) => plan.series ?? plan.id
/** Toutes les lignes nées de la même répétition : ses morceaux, et les jours changés seuls. */
const family = (plan: Plan) => db.plans.filter((p) => seriesOf(p) === seriesOf(plan)).toArray()

/** Arrête ces lignes juste avant ce jour ; celles qui commencent après partent. */
async function stop(plans: Plan[], day: string): Promise<void> {
  for (const plan of plans) {
    if (plan.date >= day) await db.plans.delete(plan.id)
    else if (plan.weekly && !(plan.until && plan.until < day)) await db.plans.put({ ...plan, until: addDays(day, -1) })
  }
}

/** Retire ce jour, ou la suite, sans toucher aux jours d'avant. */
async function takeOut(plan: Plan, day: string, scope: Scope): Promise<void> {
  if (!plan.weekly) await db.plans.delete(plan.id)
  else if (scope === 'after') await stop(await family(plan), day)
  else await db.plans.put({ ...plan, skipped: [...(plan.skipped ?? []), day] })
}

/** Change la suite d'une répétition, morceaux changés depuis compris ; les semaines retirées le restent, un jour changé seul aussi. */
async function changeRest(plan: Plan, day: string, input: PlanInput): Promise<void> {
  const rows = (await family(plan)).filter((p) => p.weekly)
  // Du jeudi au vendredi : +1 ; du dimanche au lundi : +1 aussi.
  const shift = ((((daysBetween(day, input.date) + 3) % 7) + 7) % 7) - 3
  const planned = (week: string) => [-3, -2, -1, 0, 1, 2, 3].some((i) => rows.some((p) => occursOn(p, addDays(week, i))))
  const endless = rows.some((p) => !p.until)
  // Passé ce jour, plus rien ne change d'une semaine à l'autre.
  const settled = rows.flatMap((p) => [p.date, p.until ?? p.date, ...(p.skipped ?? [])]).sort().at(-1)!
  let last = input.date
  const empty: string[] = []
  for (let date = addDays(input.date, 7); addDays(date, -shift - 3) <= settled; date = addDays(date, 7)) {
    if (planned(addDays(date, -shift))) last = date
    else empty.push(date)
  }
  const skipped = empty.filter((date) => endless || date < last)
  const replaced = addDays(input.date, -shift)
  await stop(rows, replaced < day ? replaced : day)
  await db.plans.add({ id: newId(), ...input, series: seriesOf(plan), ...(endless ? {} : { until: last }), ...(skipped.length ? { skipped } : {}) })
}

/** Change ce qui est prévu le `day`. Changé seul, un jour quitte sa répétition, qui continue sans lui. */
export const changePlan = (id: string, day: string, scope: Scope, input: PlanInput): Promise<void> =>
  db.transaction('rw', db.plans, async () => {
    const plan = await db.plans.get(id)
    if (!plan) return
    if (plan.weekly && input.weekly && scope === 'after') return changeRest(plan, day, input)
    await takeOut(plan, day, scope)
    const { weekly, ...single } = input
    const starts = weekly && !plan.weekly
    await db.plans.add({ id: newId(), ...single, ...(starts ? { weekly } : plan.weekly || plan.series ? { series: seriesOf(plan) } : {}) })
  })

export const removePlan = (id: string, day: string, scope: Scope): Promise<void> =>
  db.transaction('rw', db.plans, async () => {
    const plan = await db.plans.get(id)
    if (plan) await takeOut(plan, day, scope)
  })
