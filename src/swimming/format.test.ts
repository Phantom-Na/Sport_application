import { formatMeters } from '../workout/format'
import { formatPace100, formatSwimRecord, progressOf, crossingLine, swimHref } from './format'
import { crossing } from './swims'
import { swim } from './testSwims'

const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')

test('mètres d’une séance, allure et records', () => {
  expect(formatMeters(1800)).toBe('1\u00a0800\u00a0m')
  expect(plain(formatPace100({ meters: 1800, seconds: 2304 }))).toBe('2:08 /100 m')
  expect(plain(formatSwimRecord('distance', 2400))).toBe('2 400 m')
  expect(plain(formatSwimRecord('pace', 125))).toBe('2:05 /100 m')
})

describe('la traversée en cours', () => {
  const at = (meters: number) => progressOf(crossing([swim(1, meters, meters)]))
  const shown = (meters: number) => [plain(at(meters).done), plain(at(meters).left)]

  test('des kilomètres, et des mètres quand il en reste moins d’un', () => {
    expect(shown(1000)).toEqual(['1 km', '1,5 km'])
    expect(shown(1800)).toEqual(['1,8 km', '700 m'])
    expect(shown(23_500 + 8925)).toEqual(['8,92 km', '5,48 km'])
  })

  test('presque finie : jamais « 2,5 sur 2,5 » ni « encore 0 m »', () => {
    expect(shown(2499)).toEqual(['2,49 km', '10 m'])
  })

  test('au départ, puis tout fait', () => {
    expect(progressOf(crossing([]))).toMatchObject({ index: 0, share: 0, finished: false })
    expect(progressOf(crossing([swim(1, 300_000, 1)]))).toMatchObject({ index: 11, share: 1, finished: true })
  })

  test('en une ligne', () => {
    expect(plain(crossingLine(crossing([swim(1, 32_400, 1)])))).toBe('Gibraltar · 8,9 / 14,4 km')
    expect(crossingLine(crossing([swim(1, 300_000, 1)]))).toBe('Les 12 traversées sont faites')
  })
})

test('le bilan d’une séance', () => expect(swimHref('a', '/aujourdhui')).toBe('#/programme/natation/fin?id=a&retour=%2Faujourdhui'))
