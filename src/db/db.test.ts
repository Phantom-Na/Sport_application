import { DATA_TABLES, db, ensureFirstUse, requestPersistentStorage } from './db'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

test('ensureFirstUse écrit la date une seule fois', async () => {
  await ensureFirstUse(new Date('2026-12-03T10:00:00Z'))
  await ensureFirstUse(new Date('2026-12-10T10:00:00Z'))
  expect((await db.meta.get('firstUseAt'))?.value).toBe('2026-12-03T10:00:00.000Z')
})

test('DATA_TABLES exclut meta', () => expect(DATA_TABLES.map((t) => t.name)).not.toContain('meta'))

test('requestPersistentStorage renvoie false si l’API manque', async () =>
  expect(await requestPersistentStorage()).toBe(false))
