import { toLocalDateKey } from './dates'

test('jour local même à 23 h 30', () => expect(toLocalDateKey(new Date(2026, 11, 3, 23, 30))).toBe('2026-12-03'))
test('jour local juste après minuit', () => expect(toLocalDateKey(new Date(2026, 11, 4, 0, 10))).toBe('2026-12-04'))
