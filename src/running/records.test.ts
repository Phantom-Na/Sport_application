import { recordsOf } from './records'

test('la première marque n’est pas un record battu ; un temps se bat vers le bas, une distance vers le haut', () => {
  const rows = [{ id: 'a', far: 100, time: 50 }, { id: 'b', far: 120, time: 60 }, { id: 'c', far: 120, time: 40 }, { id: 'd', far: 90, time: undefined }]
  const { best, beaten } = recordsOf(rows, ['far', 'time'], ({ far, time }) => ({ far, time }), ['time'])
  expect(best).toEqual({ far: 120, time: 40 })
  expect([...beaten]).toEqual([
    ['a', []],
    ['b', [{ kind: 'far', value: 120, previous: 100 }]],
    ['c', [{ kind: 'time', value: 40, previous: 50 }]],
    ['d', []],
  ])
})
