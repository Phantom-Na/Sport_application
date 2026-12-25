import { newId } from './newId'

afterEach(() => vi.useRealTimers())

test('un identifiant plus récent passe toujours après, et garde la forme d’un UUID', () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 18), toFake: ['Date'] })
  const ids = Array.from({ length: 20 }, () => {
    vi.setSystemTime(Date.now() + 1)
    return newId()
  })
  expect([...ids].sort((a, b) => a.localeCompare(b))).toEqual(ids)
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
})
