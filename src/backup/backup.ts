import { DATA_TABLES, db } from '../db/db'
import { toLocalDateKey } from '../lib/dates'

export const SCHEMA_VERSION = 11
const FORMAT = 'sport-backup'
const DAY_MS = 24 * 60 * 60 * 1000

export interface BackupFile {
  format: 'sport-backup'
  schemaVersion: number
  exportedAt: string
  data: Record<string, unknown[]>
}

export class BackupError extends Error {}

const NOT_A_BACKUP = "Ce fichier n'est pas une sauvegarde de l'app."
const TOO_NEW = "Cette sauvegarde vient d'une version plus récente de l'app. Mets l'app à jour puis réessaie."

export async function exportAll(now: Date): Promise<BackupFile> {
  const data: Record<string, unknown[]> = {}
  await db.transaction('r', DATA_TABLES, async () => {
    for (const table of DATA_TABLES) data[table.name] = await table.toArray()
  })
  return { format: FORMAT, schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), data }
}

export function backupFileName(now: Date): string {
  return `sport-sauvegarde-${toLocalDateKey(now)}.json`
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function parseBackup(text: string): BackupFile {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new BackupError(NOT_A_BACKUP)
  }
  if (!isObject(raw) || raw.format !== FORMAT) throw new BackupError(NOT_A_BACKUP)
  const version = raw.schemaVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) throw new BackupError(NOT_A_BACKUP)
  if (version > SCHEMA_VERSION) throw new BackupError(TOO_NEW)
  if (!isObject(raw.data)) throw new BackupError(NOT_A_BACKUP)
  const data: Record<string, unknown[]> = {}
  for (const table of DATA_TABLES) {
    const rows = raw.data[table.name] ?? []
    if (!Array.isArray(rows) || !rows.every(isObject)) throw new BackupError(NOT_A_BACKUP)
    data[table.name] = rows
  }
  return { format: FORMAT, schemaVersion: version, exportedAt: String(raw.exportedAt ?? ''), data }
}

/** Remplace toutes les données par celles de la sauvegarde, en une seule transaction. */
export async function importReplaceAll(b: BackupFile): Promise<void> {
  await db.transaction('rw', DATA_TABLES, async () => {
    for (const table of DATA_TABLES) {
      await table.clear()
      await table.bulkAdd(b.data[table.name] ?? [])
    }
  })
}

export function isBackupOverdue(meta: { lastBackupAt: string | null; firstUseAt: string | null }, now: Date): boolean {
  const reference = meta.lastBackupAt ?? meta.firstUseAt
  if (!reference) return false
  return now.getTime() - new Date(reference).getTime() > 7 * DAY_MS
}

export async function markBackupDone(now: Date): Promise<void> {
  await db.meta.put({ key: 'lastBackupAt', value: now.toISOString() })
}
