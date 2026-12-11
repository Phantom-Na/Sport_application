import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { Routed } from './testHarness'

const pick = (q = '') => `#${'/programme/mon-programme/choisir'}?seance=s${q}`

beforeEach(async () => {
  await resetDb()
  await db.programSessions.add({ id: 's', name: 'Jambes', order: 0, exercises: [{ exerciseId: 'perso:r', name: 'Rameur', sets: 3, mode: 'duree' }] })
  location.hash = pick()
})

test('accueil : carte Mes exercices avec Ajouter, puis Créer un exercice', async () => {
  await db.customExercises.bulkAdd([
    { id: 'perso:p', name: 'Presse', group: 'quadriceps', mode: 'reps' },
    { id: 'perso:r', name: 'Rameur', mode: 'duree' },
  ])
  render(<Routed />)
  const card = within(await screen.findByRole('list', { name: 'Mes exercices' }))
  expect(card.getByRole('button', { name: 'Rameur : déjà dans la séance' })).toBeDisabled()
  expect(screen.getByRole('link', { name: 'Créer un exercice' })).toHaveAttribute('href', '#/programme/exercices/perso?seance=s')
  const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
  expect(titles.indexOf('Mes exercices')).toBeLessThan(titles.indexOf('Par muscle'))
  await userEvent.click(card.getByRole('button', { name: 'Ajouter Presse' }))
  await screen.findByRole('heading', { level: 1, name: 'Modifier la séance' })
  const s = await db.programSessions.get('s')
  expect(s?.exercises[1]).toMatchObject({ exerciseId: 'perso:p', name: 'Presse', sets: 3, mode: 'reps' })
})

test('sans exercice perso, seul le bouton Créer un exercice apparaît', async () => {
  render(<Routed />)
  expect(await screen.findByRole('link', { name: 'Créer un exercice' })).toBeInTheDocument()
  expect(screen.queryByRole('list', { name: 'Mes exercices' })).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Mes exercices' })).toBeNull()
})

test('recherche : les exercices perso d’abord, marqués « À toi »', async () => {
  await db.customExercises.add({ id: 'perso:t', name: 'Presse Technogym', group: 'quadriceps', mode: 'poids' })
  render(<Routed />)
  await userEvent.type(await screen.findByRole('searchbox', { name: 'Rechercher un exercice' }), 'presse')
  const items = within(screen.getByRole('list', { name: 'Résultats' })).getAllByRole('listitem')
  expect(items[0]).toHaveTextContent(/^Presse Technogym À toi/)
  expect(items.length).toBeGreaterThan(1)
  expect(screen.getByText('Pas dans la liste ?')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Créer « presse »' })).toHaveAttribute('href', '#/programme/exercices/perso?seance=s&nom=presse')
})

test('recherche sans résultat : Créer « … » préremplit le nom', async () => {
  render(<Routed />)
  await userEvent.type(await screen.findByRole('searchbox', { name: 'Rechercher un exercice' }), '  zzz machine ')
  expect(screen.getByText('Aucun exercice ne correspond.')).toBeInTheDocument()
  expect(screen.queryByText('Pas dans la liste ?')).toBeNull()
  const create = screen.getByRole('link', { name: 'Créer « zzz machine »' })
  expect(create.getAttribute('href')).toBe('#/programme/exercices/perso?seance=s&nom=zzz+machine')
})

test('dans un groupe, carte Mes exercices en tête', async () => {
  await db.customExercises.bulkAdd([
    { id: 'perso:p', name: 'Presse', group: 'quadriceps', mode: 'poids' },
    { id: 'perso:d', name: 'Tirage', group: 'dos', mode: 'poids' },
  ])
  render(<Routed />)
  await screen.findByRole('list', { name: 'Mes exercices' })
  await userEvent.click(screen.getByRole('button', { name: 'Quadriceps' }))
  const first = document.querySelector('main section.card')
  expect(first).not.toBeNull()
  expect(within(first as HTMLElement).getByRole('heading', { name: 'Mes exercices' })).toBeInTheDocument()
  expect(within(first as HTMLElement).getByRole('button', { name: 'Ajouter Presse' })).toBeInTheDocument()
  expect(within(first as HTMLElement).queryByText('Tirage')).toBeNull()
})
