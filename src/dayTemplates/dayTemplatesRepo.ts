import { db } from '../db/db'
import type { DayTemplate, DayTemplateMeal, Meal } from '../db/types'
import { normalizeText } from '../foods/search'
import { listMealsWithEntries, nextCreatedAt } from '../journal/journalRepo'
import { scaleNutrients, sumNutrients, type NutrientTotals } from '../nutrition/nutrients'

export const DAY_TEMPLATE_NAME_MAX = 60

const cleanName = (name: string) => name.trim().slice(0, DAY_TEMPLATE_NAME_MAX)
const sameName = (a: string, b: string) => normalizeText(a.trim()) === normalizeText(b.trim())

/** Journées types, par ordre alphabétique. */
export async function listDayTemplates(): Promise<DayTemplate[]> {
  const rows = await db.dayTemplates.toArray()
  return rows.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

/** La journée type de ce nom, sans tenir compte des accents ni des majuscules. */
export async function findDayTemplateByName(name: string): Promise<DayTemplate | undefined> {
  return db.dayTemplates.filter((t) => sameName(t.name, name)).first()
}

/**
 * Copie les repas du jour qui ont des aliments (nom, heure, aliments) sous ce nom. Une journée type de même nom est
 * remplacée et garde son identifiant. Les compléments n'y sont pas.
 */
export async function saveDayAsTemplate(date: string, name: string): Promise<string> {
  const clean = cleanName(name) || 'Journée type'
  return db.transaction('rw', db.meals, db.entries, db.dayTemplates, async () => {
    const day = await listMealsWithEntries(date)
    const meals: DayTemplateMeal[] = day
      .filter(({ entries }) => entries.length > 0)
      .map(({ meal, entries }) => ({
        name: meal.name,
        time: meal.time,
        items: entries.map((e) => ({ foodRef: e.foodRef, foodName: e.foodName, grams: e.grams, per100: { ...e.per100 } })),
      }))
    const id = (await findDayTemplateByName(clean))?.id ?? crypto.randomUUID()
    await db.dayTemplates.put({ id, name: clean, meals })
    return id
  })
}

/**
 * Remet la journée type sur `date` : chaque repas va dans le premier repas du jour de même nom pas encore servi,
 * sinon il est créé à son heure. Les aliments sont copiés, à la suite de ceux déjà notés.
 */
export async function applyDayTemplate(id: string, date: string): Promise<void> {
  await db.transaction('rw', db.dayTemplates, db.meals, db.entries, async () => {
    const template = await db.dayTemplates.get(id)
    if (!template) return
    const dayMeals: Meal[] = await db.meals.where('date').equals(date).toArray()
    dayMeals.sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name, 'fr'))
    const used = new Set<string>()
    for (const tm of template.meals) {
      let mealId = dayMeals.find((m) => !used.has(m.id) && sameName(m.name, tm.name))?.id
      if (!mealId) {
        mealId = crypto.randomUUID()
        await db.meals.add({ id: mealId, date, name: tm.name, time: tm.time })
      }
      used.add(mealId)
      for (const item of tm.items) {
        await db.entries.add({
          id: crypto.randomUUID(),
          mealId,
          foodRef: item.foodRef,
          foodName: item.foodName,
          grams: item.grams,
          per100: { ...item.per100 },
          createdAt: nextCreatedAt(),
        })
      }
    }
  })
}

export async function renameDayTemplate(id: string, name: string): Promise<void> {
  const clean = cleanName(name)
  if (clean) await db.dayTemplates.update(id, { name: clean })
}

export async function deleteDayTemplate(id: string): Promise<void> {
  await db.dayTemplates.delete(id)
}

/** Total de la journée type (compléments non compris). */
export function dayTemplateTotals(t: DayTemplate): NutrientTotals {
  return sumNutrients(t.meals.flatMap((m) => m.items.map((i) => scaleNutrients(i.per100, i.grams))))
}
