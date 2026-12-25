import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { Run } from '../db/types'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { w } from '../workout/testWorkouts'
import { run } from './testRuns'

beforeEach(async () => {
  await resetDb()
  // La fête déjà vue se retient avec la page de l'historique.
  history.replaceState(null, '')
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const plain = (el: Element) => el.textContent!.replace(/\u00a0/g, ' ')
const open = async (runs: Run[], query: string) => {
  await db.runs.bulkAdd(runs)
  location.hash = `#/programme/course/fin?${query}`
  render(<Routed />)
  return screen.findByRole('heading', { level: 1 })
}
const xp = () => plain(screen.getByRole('region', { name: 'Expérience gagnée' }))

test('juste enregistrée : distance, durée, allure, XP, record et semaine', async () => {
  await db.programSettings.put({ key: 'weeklyRunKm', value: 15 })
  const [old, last] = [run(22, 5.2, 1750, { weeklyGoalKm: 15 }), run(24, 5, 1620, { id: 'r', weeklyGoalKm: 15 })]
  const title = await open([old, last], 'id=r&nouveau=1&retour=%2Faujourdhui')
  expect(title).toHaveTextContent('Course enregistrée')
  expect(screen.getByText('Bravo !')).toBeInTheDocument()
  expect(plain(screen.getByRole('group', { name: 'Ta course' }))).toBe('5km27:00durée5:24par km')
  expect(xp()).toBe('Gagné aujourd’hui+110 XPCourse terminée+1001 record battu+10')
  const records = within(screen.getByRole('list', { name: 'Records battus' })).getAllByRole('listitem')
  expect(records.map(plain)).toEqual(['5 km27:00avant : 28:03'])
  expect(screen.getByText('Ton échelon · 1 sur 12')).toBeInTheDocument()
  const week = plain(screen.getByRole('region', { name: 'Ta semaine' }))
  expect(week).toContain('10,2 km sur 15 cette semaine')
  expect(week).toContain('Encore 4,8 km pour le bonus de la semaine (+100 XP)')
  await userEvent.click(screen.getByRole('button', { name: 'Terminer' }))
  expect(location.hash).toBe('#/aujourdhui')
})

test('rouverte plus tard : son jour, « Retour » et « Modifier »', async () => {
  const title = await open([run(14, 12, 4000, { id: 'r', weeklyGoalKm: 10, feeling: 'dur' }), run(23, 5, 1700)], 'id=r&retour=%2Faujourdhui%3Fd%3D2026-12-14')
  expect(title).toHaveTextContent('Course du 14 décembre')
  expect(screen.queryByText('Bravo !')).toBeNull()
  expect(screen.getByText('Ressenti : dur')).toBeInTheDocument()
  expect(xp()).toBe('Gagné le 14 décembre+200 XPCourse terminée+100Objectif de la semaine : 10 km+100')
  expect(plain(screen.getByRole('region', { name: 'Ta semaine' }))).toBe('12 km sur 10 cette semaine-làBonus de la semaine gagné (+100 XP)')
  expect(screen.getByRole('link', { name: 'Modifier' })).toHaveAttribute('href', '#/programme/course/noter?id=r&retour=%2Faujourdhui%3Fd%3D2026-12-14')
  await userEvent.click(screen.getByRole('button', { name: 'Retour' }))
  expect(location.hash).toBe('#/aujourdhui?d=2026-12-14')
})

test('deuxième course du jour, et course de moins de 1 km : pas de 100 XP, et pourquoi', async () => {
  await open([run(24, 5, 1700, { time: '08:00' }), run(24, 3, 1000, { id: 'r' })], 'id=r')
  expect(xp()).toBe('Gagné aujourd’hui+0 XPUne course est déjà comptée ce jour-là : celle-ci compte pour tes kilomètres et tes records, mais pas pour les 100 XP.')
})

test('moins de 1 km', async () => {
  await open([run(24, 0.8, 300, { id: 'r' })], 'id=r')
  expect(xp()).toBe('Gagné aujourd’hui+0 XPLes 100 XP viennent à partir de 1 km : celle-ci compte pour tes kilomètres.')
})

describe('nouvel échelon', () => {
  // 3 courses et le bonus : 400 XP à la troisième. Les séances de musculation n'y changent rien.
  const week = [run(21, 5, 1700, { weeklyGoalKm: 15 }), run(22, 5, 1700, { weeklyGoalKm: 15 }), run(24, 5, 1700, { id: 'r', weeklyGoalKm: 15 })]

  test('fêté juste après l’enregistrement', async () => {
    await open(week, 'id=r&nouveau=1')
    const dialog = screen.getByRole('dialog', { name: 'Nouvel échelon !' })
    expect(within(dialog).getByText('Tortue')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continuer' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Terminer' }))
    await screen.findByRole('heading', { level: 1, name: 'Course à pied' })
    history.back()
    expect(await screen.findByRole('heading', { level: 1, name: 'Course enregistrée' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('pas quand on rouvre la course', async () => {
    await open(week, 'id=r')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('pas pour l’XP de la musculation', async () => {
    await db.workouts.bulkAdd([w(7, 'terminee'), w(8, 'terminee'), w(9, 'terminee')])
    await open([run(24, 5, 1700, { id: 'r' })], 'id=r&nouveau=1')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText(/^100\sXP · encore 300\sXP avant Tortue/)).toBeInTheDocument()
  })
})

test('retour en arrière sur une course supprimée : on revient d’où l’on venait', async () => {
  location.hash = '#/programme/course/fin?id=xyz&retour=%2Fprogramme%2Fcourse'
  render(<Routed />)
  expect(await screen.findByRole('heading', { level: 1, name: 'Course à pied' })).toBeInTheDocument()
  expect(location.hash).toBe('#/programme/course')
})
