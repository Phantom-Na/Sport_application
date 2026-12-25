import { currentStage, passStages } from './stages'

const steps = (...meters: number[]) => meters.map((m, i) => ({ date: `2026-12-0${i + 1}`, meters: m }))

test('chaque étape part de zéro, les mètres en trop passent à la suivante', () => {
  expect(passStages(steps(60, 50, 200), [100, 150, 500])).toEqual({
    total: 310, reached: 2, here: 60, reachedOn: ['2026-12-02', '2026-12-03'], outings: [2, 2],
  })
})

test('tout juste : la suivante commence à la prochaine sortie', () => {
  expect(passStages(steps(100, 150), [100, 150, 500])).toMatchObject({ reached: 2, here: 0, outings: [1, 1] })
})

test('tout franchi : pas d’étape de plus, le total continue', () => {
  const all = passStages(steps(100, 900), [100, 150])
  expect(all).toMatchObject({ total: 1000, reached: 2, here: 750 })
  expect(currentStage(all, 2)).toBe(1)
})
