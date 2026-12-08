import type { ProgramSession } from '../db/types'
import { lastDoneLabel, nextSession } from './cycle'
import { w } from './testWorkouts'

const ex = [{ exerciseId: 'bench', name: 'bench', sets: 3, mode: 'poids' as const }]
const A: ProgramSession = { id: 'a', name: 'A', order: 0, exercises: ex }
const B: ProgramSession = { id: 'b', name: 'B', order: 1, exercises: ex }
const C: ProgramSession = { id: 'c', name: 'C', order: 2, exercises: ex }
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour)

test('suivante après la dernière finie, terminée ou incomplète, en bouclant', () => {
  expect(nextSession([C, A, B], [w(7, 'terminee', undefined, 3, 18, 'a')])?.id).toBe('b')
  expect(nextSession([A, B, C], [w(7, 'terminee', undefined, 3, 18, 'a'), w(8, 'incomplete', undefined, 3, 18, 'b')])?.id).toBe('c')
  expect(nextSession([A, B, C], [w(8, 'terminee', undefined, 3, 18, 'c')])?.id).toBe('a')
})

test('première si rien, si le modèle a été supprimé, ou en ignorant une séance en cours', () => {
  expect(nextSession([A, B], [])?.id).toBe('a')
  expect(nextSession([A, B], [w(7, 'terminee', undefined, 3, 18, 'zz')])?.id).toBe('a')
  expect(nextSession([A, B], [w(7, 'terminee', undefined, 3, 18, 'a'), w(8, 'en-cours', undefined, 3, 18, 'b')])?.id).toBe('b')
  expect(nextSession([], [])).toBeUndefined()
})

test('ignore un modèle vide', () => {
  const empty = { ...B, exercises: [] }
  expect(nextSession([A, empty, C], [w(7, 'terminee', undefined, 3, 18, 'a')])?.id).toBe('c')
  expect(nextSession([empty, C], [])?.id).toBe('c')
})

test("libellés aujourd'hui / hier / lundi, rien à 7 jours, incomplète signalée", () => {
  const list = [w(7, 'terminee', undefined, 3, 18, 'a'), w(9, 'incomplete', undefined, 3, 18, 'b'), w(10, 'terminee', undefined, 3, 9, 'c')]
  expect(lastDoneLabel('c', list, at(10))).toEqual({ label: "Faite aujourd'hui", incomplete: false })
  expect(lastDoneLabel('b', list, at(10))).toEqual({ label: 'Faite hier', incomplete: true })
  expect(lastDoneLabel('a', list, at(10))).toEqual({ label: 'Faite lundi', incomplete: false })
  expect(lastDoneLabel('a', list, at(13, 23))).toEqual({ label: 'Faite lundi', incomplete: false })
  expect(lastDoneLabel('a', list, at(14, 1))).toBeUndefined()
  expect(lastDoneLabel('zz', list, at(10))).toBeUndefined()
})
