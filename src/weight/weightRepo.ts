import { db } from '../db/db'
import type { WeighIn } from '../db/types'

export async function addWeighIn(date: string, kg: number): Promise<string> {
  const id = crypto.randomUUID()
  await db.weighIns.add({ id, date, kg })
  return id
}

export async function deleteWeighIn(id: string): Promise<void> {
  await db.weighIns.delete(id)
}

export async function listWeighIns(): Promise<WeighIn[]> {
  return db.weighIns.orderBy('date').toArray()
}

export async function latestWeighIn(): Promise<WeighIn | undefined> {
  return db.weighIns.orderBy('date').last()
}
