import { render, screen, within } from '@testing-library/react'
import { db } from '../db/db'
import { match, training } from '../football/testFootball'
import { resetDb } from '../test/resetDb'
import { ROUTES } from '../app/router'
import { WorkoutModule } from './WorkoutModule'
import { run } from '../running/testRuns'
import { swim } from '../swimming/testSwims'
import { kg, w } from './testWorkouts'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 12), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const open = (query = '') => render(<WorkoutModule path={ROUTES.rank} params={new URLSearchParams(query)} />)
const row = (name: string) => within(screen.getByRole('listitem', { name: new RegExp(name) }))

test('Échelon : carte de l’échelon, totaux, dates d’atteinte, échelon actuel et seuils suivants', async () => {
  // 3 séances + bonus la semaine du 30 nov. (400 XP le 2 déc.), puis un record le 8 déc.
  await db.workouts.bulkAdd([
    w(-0, 'terminee', [['bench', [kg(60, 10)]]]),
    w(1, 'terminee'),
    w(2, 'terminee'),
    w(8, 'terminee', [['bench', [kg(65, 10)]]]),
  ])
  open()
  expect(screen.getByRole('heading', { level: 1, name: 'Échelon' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/musculation')
  const totals = await screen.findByRole('group', { name: 'Totaux' })
  expect(screen.getByText('Ton échelon · 2 sur 12')).toBeInTheDocument()
  expect(screen.getByText(/510 XP · encore 490 XP avant Lune/)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Voir tous les échelons/ })).toBeNull()
  expect(totals).toHaveTextContent('510XP au total')
  expect(totals).toHaveTextContent('4séances')
  expect(totals).toHaveTextContent('1record')
  expect(row('Cérès').getByText('Au départ')).toBeInTheDocument()
  expect(row('Pluton').getByText('Toi')).toBeInTheDocument()
  expect(row('Pluton').getByText(/510 XP · prochain à 1\s000 XP/)).toBeInTheDocument()
  expect(row('Lune').getByText(/À 1\s000 XP/)).toBeInTheDocument()
  expect(row('Soleil').getByText(/À 22\s000 XP/)).toBeInTheDocument()
})

test('date d’atteinte : celle de la séance qui franchit le seuil', async () => {
  // 24–26 nov. : 400 XP (Pluton le 26) ; 1er–3 déc. : 800 ; 8 et 9 déc. : 1 000 (Lune le 9).
  const days = [-6, -5, -4, 1, 2, 3, 8, 9]
  await db.workouts.bulkAdd(days.map((d) => w(d, 'terminee')))
  open()
  await screen.findByRole('group', { name: 'Totaux' })
  expect(row('Pluton').getByText('Atteint le 26 nov.')).toBeInTheDocument()
  expect(row('Lune').getByText('Toi')).toBeInTheDocument()
  expect(row('Lune').getByText(/1\s000 XP · prochain à 1\s800 XP/)).toBeInTheDocument()
})

test('au Soleil : « Échelon maximal atteint »', async () => {
  await db.workouts.bulkAdd(Array.from({ length: 200 }, (_, i) => w(10 - i, 'terminee')))
  open()
  await screen.findByRole('group', { name: 'Totaux' })
  expect(row('Soleil').getByText(/Échelon maximal atteint/)).toBeInTheDocument()
  expect(row('Soleil').getByText('Toi')).toBeInTheDocument()
})

describe('un échelon par sport', () => {
  beforeEach(async () => {
    await db.workouts.bulkAdd([w(7, 'terminee'), w(8, 'terminee')])
    await db.runs.bulkAdd([run(7, 5, 1700), run(8, 5, 1600), run(9, 5, 1600)])
  })

  test('musculation : les courses n’y comptent pas', async () => {
    open()
    const totals = await screen.findByRole('group', { name: 'Totaux' })
    expect(totals).toHaveTextContent('200XP au total')
    expect(totals).toHaveTextContent('2séances')
    expect(totals).not.toHaveTextContent('course')
  })

  test('course à pied : son XP, ses courses, ses records, retour à sa page', async () => {
    open('sport=course')
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/course')
    const totals = await screen.findByRole('group', { name: 'Totaux' })
    expect(totals).toHaveTextContent('310XP au total')
    expect(totals).toHaveTextContent('3courses')
    expect(totals).toHaveTextContent('1record')
    expect(totals).not.toHaveTextContent('séance')
    expect(screen.queryByText('Cérès')).toBeNull()
  })

  test('course à pied : douze animaux, du plus lent au plus rapide', async () => {
    open('sport=course')
    const list = await screen.findByRole('list')
    expect(within(list).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'))).toEqual([
      '1 Escargot', '2 Tortue', '3 Hérisson', '4 Poule', '5 Écureuil', '6 Chat', '7 Renard', '8 Loup', '9 Cerf', '10 Cheval', '11 Lièvre', '12 Guépard',
    ])
    expect(row('Escargot').getByText('Toi')).toBeInTheDocument()
    expect(screen.getByText(/^310\sXP · encore 90\sXP avant Tortue$/)).toBeInTheDocument()
    expect(document.querySelector('.planet')).toBeNull()
  })

  test('natation : douze animaux marins dans leur rond, ses séances et ses records, retour à sa page', async () => {
    await db.swims.bulkAdd([swim(1, 1000, 1300), swim(2, 1500, 1890), swim(7, 800, 1100), swim(8, 800, 1100)])
    open('sport=natation')
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/natation')
    const list = await screen.findByRole('list')
    expect(within(list).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'))).toEqual([
      '1 Crevette', '2 Poisson-clown', '3 Crabe', '4 Poisson-globe', '5 Homard', '6 Pieuvre',
      '7 Manchot', '8 Tortue de mer', '9 Phoque', '10 Dauphin', '11 Requin', '12 Baleine',
    ])
    expect([...list.querySelectorAll('.animal')].map((a) => a.textContent)).toEqual(['🦐', '🐠', '🦀', '🐡', '🦞', '🐙', '🐧', '🐢', '🦭', '🐬', '🦈', '🐋'])
    expect(row('Poisson-clown').getByText('Toi')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Totaux' }).textContent).toBe('420XP au total4séances2records')
  })

  test('football : quinze divisions, ses matchs et ses entraînements, retour à sa page', async () => {
    await db.football.bulkAdd([training(8), training(10), match(13, 2, 1, 1)])
    open('sport=football')
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/football')
    const list = await screen.findByRole('list')
    expect(within(list).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'))).toEqual([
      '1 Départemental 6', '2 Départemental 5', '3 Départemental 4', '4 Départemental 3', '5 Départemental 2', '6 Départemental 1',
      '7 Régional 3', '8 Régional 2', '9 Régional 1', '10 National 2', '11 National 1', '12 Ligue 3', '13 Ligue 2', '14 Ligue 1', '15 Ligue des champions',
    ])
    expect(row('Départemental 5').getByText('Toi')).toBeInTheDocument()
    expect(document.body).toHaveTextContent('Ton échelon · 2 sur 15')
    // 410 XP, entre 200 et 500 : 70 % de la marche, en haut et dans la liste.
    expect([...document.querySelectorAll<HTMLElement>('.xp-bar i')].map((i) => i.style.width)).toEqual(['70%', '70%'])
    expect(row('Départemental 4').getByText(/^À 500\sXP$/)).toBeInTheDocument()
    expect(row('Ligue des champions').getByText(/^À 22\s000\sXP$/)).toBeInTheDocument()
    expect([...list.querySelectorAll('svg[data-rank] text')].map((t) => t.textContent)).toEqual(['D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'R3', 'R2', 'R1', 'N2', 'N1', 'L3', 'L2', 'L1'])
    expect(list.querySelector('svg[data-rank="Ligue des champions"]')).not.toBeNull()
    expect(screen.getByRole('group', { name: 'Totaux' }).textContent).toBe('410XP au total1match2entraînements')
  })
})
