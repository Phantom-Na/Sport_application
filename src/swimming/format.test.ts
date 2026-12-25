import { formatMeters } from '../workout/format'
import { formatPace100, formatSwimRecord, swimHref } from './format'

const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')

test('mètres d’une séance, allure et records', () => {
  expect(formatMeters(1800)).toBe('1\u00a0800\u00a0m')
  expect(plain(formatPace100({ meters: 1800, seconds: 2304 }))).toBe('2:08 /100 m')
  expect(plain(formatSwimRecord('distance', 2400))).toBe('2 400 m')
  expect(plain(formatSwimRecord('pace', 125))).toBe('2:05 /100 m')
})

test('le bilan d’une séance', () => expect(swimHref('a', '/aujourdhui')).toBe('#/programme/natation/fin?id=a&retour=%2Faujourdhui'))
