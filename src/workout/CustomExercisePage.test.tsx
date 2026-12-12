import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { Routed } from './testHarness'

beforeEach(async () => {
  await resetDb()
  location.hash = '#/programme/exercices/perso'
})
afterEach(() => vi.restoreAllMocks())

const save = () => screen.getByRole('button', { name: 'Enregistrer' })

test('crée un exercice depuis l’onglet Exercices et y revient', async () => {
  render(<Routed />)
  expect(await screen.findByRole('heading', { level: 1, name: 'Nouvel exercice' })).toBeInTheDocument()
  await userEvent.type(screen.getByRole('textbox', { name: 'Nom' }), 'Presse Technogym')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Groupe musculaire' }), 'Quadriceps')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Saisie' }), 'Durée')
  await userEvent.type(screen.getByRole('textbox', { name: 'Notes (facultatif)' }), 'Siège cran 4')
  await userEvent.click(save())
  await waitFor(() => expect(location.hash).toBe('#/programme/exercices'))
  const [row] = await db.customExercises.toArray()
  expect(row).toMatchObject({ name: 'Presse Technogym', group: 'quadriceps', mode: 'duree', notes: 'Siège cran 4' })
})

test('par défaut : aucun groupe, saisie en poids × rép.', async () => {
  render(<Routed />)
  expect(await screen.findByRole('combobox', { name: 'Groupe musculaire' })).toHaveDisplayValue('Aucun groupe')
  expect(screen.getByRole('combobox', { name: 'Saisie' })).toHaveDisplayValue('Poids × rép.')
  expect(screen.getByRole('textbox', { name: 'Notes (facultatif)' })).toHaveAttribute('placeholder', 'Réglages, consignes…')
})

test('depuis une séance : préremplit le nom, crée et ajoute à la séance', async () => {
  await db.programSessions.add({ id: 's1', name: 'Jambes', order: 0, exercises: [] })
  location.hash = '#/programme/exercices/perso?seance=s1&nom=Presse%20Technogym'
  render(<Routed />)
  expect(await screen.findByRole('textbox', { name: 'Nom' })).toHaveValue('Presse Technogym')
  await userEvent.click(save())
  await waitFor(() => expect(location.hash).toBe('#/programme/mon-programme/modifier?seance=s1'))
  const [row] = await db.customExercises.toArray()
  expect((await db.programSessions.get('s1'))?.exercises).toEqual([{ exerciseId: row.id, name: 'Presse Technogym', sets: 3, mode: 'poids' }])
})

test('depuis une séance, Annuler ramène à Choisir un exercice', async () => {
  location.hash = '#/programme/exercices/perso?seance=s1'
  render(<Routed />)
  expect(await screen.findByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/mon-programme/choisir?seance=s1')
  await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(location.hash).toBe('#/programme/mon-programme/choisir?seance=s1')
})

test('retour vers un groupe de la bibliothèque, mais pas vers une autre adresse', async () => {
  location.hash = '#/programme/exercices/perso?retour=%2Fprogramme%2Fexercices%3Fgroupe%3Dquadriceps'
  const { unmount } = render(<Routed />)
  await userEvent.click(await screen.findByRole('button', { name: 'Annuler' }))
  expect(location.hash).toBe('#/programme/exercices?groupe=quadriceps')
  unmount()
  location.hash = '#/programme/exercices/perso?retour=%2Freglages'
  render(<Routed />)
  await userEvent.click(await screen.findByRole('button', { name: 'Annuler' }))
  expect(location.hash).toBe('#/programme/exercices')
})

test('Enregistrer grisé pour un nom vide ou fait d’espaces ; champs limités à 60 et 300 caractères', async () => {
  render(<Routed />)
  const name = await screen.findByRole('textbox', { name: 'Nom' })
  expect(save()).toBeDisabled()
  await userEvent.type(name, '   ')
  expect(save()).toBeDisabled()
  expect(name).toHaveAttribute('maxLength', '60')
  expect(screen.getByRole('textbox', { name: 'Notes (facultatif)' })).toHaveAttribute('maxLength', '300')
})

test('un nom déjà pris est signalé', async () => {
  await db.customExercises.add({ id: 'perso:p1', name: 'Presse à cuisses', mode: 'poids' })
  render(<Routed />)
  await userEvent.type(await screen.findByRole('textbox', { name: 'Nom' }), 'presse a cuisses')
  expect(await screen.findByText('Tu as déjà un exercice « Presse à cuisses ».')).toBeInTheDocument()
  expect(save()).toBeDisabled()
})

test('un double toucher sur Enregistrer ne crée qu’un exercice', async () => {
  await db.programSessions.add({ id: 's1', name: 'Jambes', order: 0, exercises: [] })
  location.hash = '#/programme/exercices/perso?seance=s1&nom=Rameur'
  render(<Routed />)
  await screen.findByRole('textbox', { name: 'Nom' })
  await userEvent.dblClick(save())
  await waitFor(() => expect(location.hash).toBe('#/programme/mon-programme/modifier?seance=s1'))
  expect(await db.customExercises.count()).toBe(1)
  expect((await db.programSessions.get('s1'))?.exercises).toHaveLength(1)
})

test('modifier : champs préremplis, titre « Modifier l’exercice »', async () => {
  await db.customExercises.add({ id: 'perso:abc', name: 'Rameur', group: 'dos', mode: 'duree', notes: 'Résistance 6' })
  location.hash = '#/programme/exercices/perso?id=perso%3Aabc'
  render(<Routed />)
  expect(await screen.findByRole('heading', { level: 1, name: 'Modifier l’exercice' })).toBeInTheDocument()
  expect(await screen.findByRole('textbox', { name: 'Nom' })).toHaveValue('Rameur')
  expect(screen.getByRole('combobox', { name: 'Groupe musculaire' })).toHaveDisplayValue('Dos')
  expect(screen.getByRole('combobox', { name: 'Saisie' })).toHaveDisplayValue('Durée')
  expect(screen.getByRole('textbox', { name: 'Notes (facultatif)' })).toHaveValue('Résistance 6')
  await userEvent.clear(screen.getByRole('textbox', { name: 'Nom' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Nom' }), 'Rameur Concept2')
  await userEvent.click(save())
  await waitFor(async () => expect((await db.customExercises.get('perso:abc'))?.name).toBe('Rameur Concept2'))
  expect(await db.customExercises.count()).toBe(1)
})

test('supprimer demande confirmation puis revient', async () => {
  await db.customExercises.add({ id: 'perso:abc', name: 'Rameur', mode: 'duree' })
  location.hash = '#/programme/exercices/perso?id=perso%3Aabc'
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  render(<Routed />)
  const remove = await screen.findByRole('button', { name: 'Supprimer cet exercice' })
  await userEvent.click(remove)
  expect(confirm).toHaveBeenCalledWith('Supprimer « Rameur » ? Tes séances passées et ta progression ne changent pas.')
  expect(await db.customExercises.count()).toBe(1)
  await userEvent.click(remove)
  await waitFor(() => expect(location.hash).toBe('#/programme/exercices'))
  expect(await db.customExercises.count()).toBe(0)
})

test('pas de bouton Supprimer pour un nouvel exercice', async () => {
  render(<Routed />)
  await screen.findByRole('textbox', { name: 'Nom' })
  expect(screen.queryByRole('button', { name: 'Supprimer cet exercice' })).not.toBeInTheDocument()
})

test('un exercice qui n’existe plus', async () => {
  location.hash = '#/programme/exercices/perso?id=perso%3Ainconnu'
  render(<Routed />)
  expect(await screen.findByText('Cet exercice n’existe plus.')).toBeInTheDocument()
})

test('enregistrer depuis une séance ne fait pas clignoter « Tu as déjà un exercice »', async () => {
  await db.programSessions.add({ id: 's1', name: 'Jambes', order: 0, exercises: [] })
  location.hash = '#/programme/exercices/perso?seance=s1&nom=Rameur'
  render(<Routed />)
  const button = await screen.findByRole('button', { name: 'Enregistrer' })
  await waitFor(() => expect(button).toBeEnabled())
  let flashed = false
  const watch = new MutationObserver(() => {
    if (document.querySelector('.field-error')) flashed = true
  })
  watch.observe(document.body, { childList: true, subtree: true })
  await userEvent.click(button)
  await waitFor(() => expect(location.hash).toBe('#/programme/mon-programme/modifier?seance=s1'))
  await screen.findByRole('heading', { level: 1, name: 'Modifier la séance' })
  watch.disconnect()
  expect(flashed).toBe(false)
})
