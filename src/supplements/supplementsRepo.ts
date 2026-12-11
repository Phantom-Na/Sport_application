import { db } from '../db/db'
import type { Supplement, SupplementFood, SupplementIntake } from '../db/types'

/** Les compléments dans l'ordre choisi. */
export async function listSupplements(): Promise<Supplement[]> {
  return db.supplements.orderBy('order').toArray()
}

/** Crée (en fin de liste) ou modifie un complément ; renvoie son id. Une dose vide ou un aliment absent ne sont pas gardés. */
export async function saveSupplement(input: { id?: string; name: string; dose?: string; food?: SupplementFood }): Promise<string> {
  return db.transaction('rw', db.supplements, async () => {
    const existing = input.id ? await db.supplements.get(input.id) : undefined
    const id = existing?.id ?? input.id ?? crypto.randomUUID()
    let order = existing?.order
    if (order === undefined) {
      const last = await db.supplements.orderBy('order').last()
      order = last ? last.order + 1 : 0
    }
    const dose = input.dose?.trim()
    const s: Supplement = { id, name: input.name.trim(), order }
    if (dose) s.dose = dose
    if (input.food) s.food = { ...input.food, per100: { ...input.food.per100 } }
    await db.supplements.put(s)
    return id
  })
}

/** Supprime le complément ; ses prises restent dans le carnet. */
export async function deleteSupplement(id: string): Promise<void> {
  await db.supplements.delete(id)
}

/** Échange la place du complément avec son voisin (-1 : vers le haut). Sans effet aux bouts. */
export async function moveSupplement(id: string, dir: -1 | 1): Promise<void> {
  await db.transaction('rw', db.supplements, async () => {
    const list = await db.supplements.orderBy('order').toArray()
    const i = list.findIndex((s) => s.id === id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= list.length) return
    await db.supplements.update(list[i].id, { order: list[j].order })
    await db.supplements.update(list[j].id, { order: list[i].order })
  })
}

export function intakeId(date: string, supplementId: string): string {
  return `${date}|${supplementId}`
}

/** Les prises d'un jour, dans l'ordre où elles ont été cochées. */
export async function listIntakes(date: string): Promise<SupplementIntake[]> {
  const intakes = await db.supplementIntakes.where('date').equals(date).toArray()
  return intakes.sort((a, b) => a.takenAt - b.takenAt)
}

/** Note la prise du jour (copie figée du complément). Déjà notée : rien ne change. */
export async function takeSupplement(date: string, s: Supplement): Promise<void> {
  const id = intakeId(date, s.id)
  await db.transaction('rw', db.supplementIntakes, async () => {
    if (await db.supplementIntakes.get(id)) return
    const intake: SupplementIntake = { id, date, supplementId: s.id, name: s.name, takenAt: Date.now() }
    if (s.dose) intake.dose = s.dose
    if (s.food) intake.food = { foodName: s.food.foodName, grams: s.food.grams, per100: { ...s.food.per100 } }
    await db.supplementIntakes.add(intake)
  })
}

export async function untakeSupplement(date: string, supplementId: string): Promise<void> {
  await db.supplementIntakes.delete(intakeId(date, supplementId))
}
