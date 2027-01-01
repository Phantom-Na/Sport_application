import { db } from '../db/db'
import type { Plan } from '../db/types'
import { addDays, weekdayMondayFirst } from '../lib/dates'
import { newId } from '../lib/newId'

export type PlanInput = Omit<Plan, 'id' | 'until' | 'skipped'>
/** Dans une répétition : seulement ce jour-là, ou lui et tous les suivants. */
export type Scope = 'day' | 'after'

export async function addPlan(input: PlanInput): Promise<void> {
  await db.plans.add({ id: newId(), ...input })
}

/** Retire ce jour, ou la suite, sans toucher aux jours d'avant. */
async function takeOut(plan: Plan, day: string, scope: Scope): Promise<void> {
  if (!plan.weekly || (scope === 'after' && day <= plan.date)) await db.plans.delete(plan.id)
  else if (scope === 'after') await db.plans.put({ ...plan, until: addDays(day, -1) })
  else await db.plans.put({ ...plan, skipped: [...(plan.skipped ?? []), day] })
}

/** Ce que la suite d'une répétition garde de l'ancienne : sa fin et ses jours retirés, décalés si elle change de jour de la semaine. */
function carried(plan: Plan, day: string, date: string): Partial<Plan> {
  const shift = weekdayMondayFirst(date) - weekdayMondayFirst(day)
  const skipped = plan.skipped?.filter((d) => d > day).map((d) => addDays(d, shift))
  return {
    ...(plan.until ? { until: plan.until < date ? date : plan.until } : {}),
    ...(skipped?.length ? { skipped } : {}),
  }
}

/** Change ce qui est prévu le `day`. Changé seul, un jour quitte sa répétition, qui continue sans lui. */
export const changePlan = (id: string, day: string, scope: Scope, input: PlanInput): Promise<void> =>
  db.transaction('rw', db.plans, async () => {
    const plan = await db.plans.get(id)
    if (!plan) return
    await takeOut(plan, day, scope)
    const { weekly, ...single } = input
    const repeats = weekly && !(plan.weekly && scope === 'day')
    await db.plans.add({ id: newId(), ...single, ...(repeats ? { weekly } : {}), ...(repeats && plan.weekly ? carried(plan, day, input.date) : {}) })
  })

export const removePlan = (id: string, day: string, scope: Scope): Promise<void> =>
  db.transaction('rw', db.plans, async () => {
    const plan = await db.plans.get(id)
    if (plan) await takeOut(plan, day, scope)
  })
