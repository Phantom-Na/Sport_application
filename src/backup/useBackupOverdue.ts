import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { isBackupOverdue } from './backup'

export function useBackupMeta(): { lastBackupAt: string | null; firstUseAt: string | null } | undefined {
  return useLiveQuery(async () => ({
    lastBackupAt: (await db.meta.get('lastBackupAt'))?.value ?? null,
    firstUseAt: (await db.meta.get('firstUseAt'))?.value ?? null,
  }))
}

export function useBackupOverdue(): boolean {
  const meta = useBackupMeta()
  return meta ? isBackupOverdue(meta, new Date()) : false
}
