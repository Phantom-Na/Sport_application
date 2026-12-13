import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { listSessions } from './programRepo'
import { Routed } from './testHarness'

beforeEach(async () => {
  await resetDb()
  location.hash = '#/programme/mon-programme/modifier'
})

const ex = (id: string, name = id) => ({ exerciseId: id, name, sets: 3, mode: 'poids' as const })

async function createPecs() {
  render(<Routed />)
  await userEvent.type(await screen.findByRole('textbox', { name: 'Nom de la nouvelle séance' }), 'Pecs / Triceps')
  await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
  await screen.findByRole('textbox', { name: 'Nom de la séance' })
  return (await listSessions())[0]
}

test('créer « Pecs / Triceps », chercher « developpe couche » → « Développé couché à la barre » ajouté avec 3 séries en poids', async () => {
  const s = await createPecs()
  expect(location.hash).toBe(`#/programme/mon-programme/modifier?seance=${s.id}`)
  expect(screen.getByRole('textbox', { name: 'Nom de la séance' })).toHaveValue('Pecs / Triceps')
  await userEvent.click(screen.getByRole('link', { name: '+ Ajouter un exercice' }))
  await userEvent.type(await screen.findByRole('searchbox', { name: 'Rechercher un exercice' }), 'developpe couche')
  await userEvent.click(await screen.findByRole('button', { name: 'Ajouter Développé couché à la barre' }))
  await screen.findByRole('heading', { level: 1, name: 'Modifier la séance' })
  expect(location.hash).toBe(`#/programme/mon-programme/modifier?seance=${s.id}`)
  expect((await listSessions())[0].exercises).toEqual([{ exerciseId: 'bench-press', name: 'Développé couché à la barre', sets: 3, mode: 'poids' }])
  expect(await screen.findByText('Développé couché à la barre')).toBeInTheDocument()
})

test('la recherche ignore accents et majuscules et montre au plus 30 résultats', async () => {
  await db.programSessions.add({ id: 's', name: 'A', order: 0, exercises: [] })
  location.hash = '#/programme/mon-programme/choisir?seance=s'
  render(<Routed />)
  const search = await screen.findByRole('searchbox', { name: 'Rechercher un exercice' })
  await userEvent.type(search, 'ÉTIREMENT')
  const results = await screen.findByRole('list', { name: 'Résultats' })
  expect(within(results).getAllByRole('listitem')).toHaveLength(30)
})

test('un étirement s’ajoute en durée, en passant par les groupes', async () => {
  await db.programSessions.add({ id: 's', name: 'A', order: 0, exercises: [] })
  location.hash = '#/programme/mon-programme/choisir?seance=s'
  render(<Routed />)
  await userEvent.click(await screen.findByRole('button', { name: /Adducteurs/ }))
  await userEvent.click(await screen.findByRole('button', { name: "Ajouter Étirement des adducteurs à l'élastique" }))
  await screen.findByRole('heading', { level: 1, name: 'Modifier la séance' })
  expect((await listSessions())[0].exercises).toEqual([{ exerciseId: 'banded-adductor-stretch', name: "Étirement des adducteurs à l'élastique", sets: 3, mode: 'duree' }])
})

test('séries bornées de 1 à 10, mode modifiable, exercice retiré', async () => {
  await db.programSessions.add({ id: 's', name: 'A', order: 0, exercises: [ex('bench', 'Développé couché')] })
  location.hash = '#/programme/mon-programme/modifier?seance=s'
  render(<Routed />)
  const more = await screen.findByRole('button', { name: 'Plus de séries : Développé couché' })
  for (let i = 0; i < 8; i++) await userEvent.click(more)
  expect(await screen.findByText('10')).toBeInTheDocument()
  expect(more).toBeDisabled()
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Saisie : Développé couché' }), 'reps')
  await vi.waitFor(async () => expect((await listSessions())[0].exercises[0]).toMatchObject({ sets: 10, mode: 'reps' }))
  await userEvent.click(screen.getByRole('button', { name: 'Retirer Développé couché' }))
  await vi.waitFor(async () => expect((await listSessions())[0].exercises).toEqual([]))
})

test('séance vide supprimée au retour, et c’est dit', async () => {
  await createPecs()
  await userEvent.click(screen.getByRole('link', { name: '‹ Retour' }))
  expect(await screen.findByText('« Pecs / Triceps » supprimée : elle n’avait aucun exercice.')).toBeInTheDocument()
  expect(await db.programSessions.count()).toBe(0)
  expect(location.hash).toBe('#/programme/mon-programme/modifier')
})

test('réordonner les séances et les exercices ; supprimer une séance après confirmation', async () => {
  await db.programSessions.bulkAdd([
    { id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench', 'Développé couché'), ex('dips', 'Dips')] },
    { id: 'b', name: 'Dos', order: 1, exercises: [ex('row', 'Rowing')] },
  ])
  render(<Routed />)
  await userEvent.click(await screen.findByRole('button', { name: 'Descendre Pecs' }))
  await vi.waitFor(async () => expect((await listSessions()).map((s) => s.name)).toEqual(['Dos', 'Pecs']))
  vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
  await userEvent.click(screen.getByRole('button', { name: 'Supprimer Dos' }))
  await vi.waitFor(async () => expect((await listSessions()).map((s) => s.name)).toEqual(['Pecs']))
  await userEvent.click(screen.getByRole('link', { name: /Pecs/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Monter Dips' }))
  await vi.waitFor(async () => expect((await listSessions())[0].exercises.map((e) => e.exerciseId)).toEqual(['dips', 'bench']))
})

test('renommer une séance', async () => {
  await db.programSessions.add({ id: 's', name: 'A', order: 0, exercises: [ex('bench')] })
  location.hash = '#/programme/mon-programme/modifier?seance=s'
  render(<Routed />)
  const name = await screen.findByRole('textbox', { name: 'Nom de la séance' })
  await userEvent.clear(name)
  await userEvent.type(name, 'Jambes')
  await vi.waitFor(async () => expect((await listSessions())[0].name).toBe('Jambes'))
})

describe('double toucher', () => {
  test('« Créer » deux fois de suite ne crée qu’une séance', async () => {
    render(<Routed />)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Nom de la nouvelle séance' }), 'Pecs')
    await userEvent.dblClick(screen.getByRole('button', { name: 'Créer' }))
    await screen.findByRole('textbox', { name: 'Nom de la séance' })
    expect(await db.programSessions.count()).toBe(1)
  })

  test('« Ajouter » deux fois de suite n’ajoute l’exercice qu’une fois', async () => {
    await db.programSessions.add({ id: 's', name: 'A', order: 0, exercises: [] })
    location.hash = '#/programme/mon-programme/choisir?seance=s'
    render(<Routed />)
    await userEvent.type(await screen.findByRole('searchbox', { name: 'Rechercher un exercice' }), 'developpe couche')
    await userEvent.dblClick(await screen.findByRole('button', { name: 'Ajouter Développé couché à la barre' }))
    await screen.findByRole('textbox', { name: 'Nom de la séance' })
    expect((await listSessions())[0].exercises).toHaveLength(1)
  })

  test('✕ ou ↓ touchés deux fois n’agissent que sur l’exercice visé', async () => {
    await db.programSessions.add({ id: 's', name: 'A', order: 0, exercises: [ex('bench', 'Développé couché'), ex('dips', 'Dips'), ex('row', 'Rowing')] })
    location.hash = '#/programme/mon-programme/modifier?seance=s'
    render(<Routed />)
    await userEvent.dblClick(await screen.findByRole('button', { name: 'Descendre Développé couché' }))
    await vi.waitFor(async () => expect((await listSessions())[0].exercises.map((e) => e.exerciseId)).toEqual(['dips', 'bench', 'row']))
    await vi.waitFor(() => expect(document.querySelector('[inert]')).toBeNull(), { timeout: 2000 })
    await userEvent.dblClick(screen.getByRole('button', { name: 'Retirer Dips' }))
    await vi.waitFor(async () => expect((await listSessions())[0].exercises.map((e) => e.exerciseId)).toEqual(['bench', 'row']))
  })
})

test('le choix d’un exercice signale ceux déjà dans la séance', async () => {
  await db.programSessions.add({ id: 's', name: 'A', order: 0, exercises: [ex('bench-press', 'Développé couché à la barre')] })
  location.hash = '#/programme/mon-programme/choisir?seance=s'
  render(<Routed />)
  await userEvent.type(await screen.findByRole('searchbox', { name: 'Rechercher un exercice' }), 'developpe couche')
  expect(await screen.findByRole('button', { name: 'Développé couché à la barre : déjà dans la séance' })).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Ajouter Développé couché à la barre' })).toBeNull()
})

test('repos entre séries par exercice et repos entre exercices, par pas de 15 s', async () => {
  await db.programSessions.add({ id: 's', name: 'Pecs', order: 0, exercises: [ex('bench', 'Développé couché')] })
  location.hash = '#/programme/mon-programme/modifier?seance=s'
  render(<Routed />)
  const row = within(await screen.findByRole('listitem'))
  expect(row.getByText('Repos')).toBeInTheDocument()
  expect(row.getByText('entre les séries')).toBeInTheDocument()
  expect(row.getByText('1 min 30 s')).toBeInTheDocument()
  await userEvent.click(row.getByRole('button', { name: 'Plus de repos : Développé couché' }))
  await vi.waitFor(async () => expect((await db.programSessions.get('s'))?.exercises[0].rest).toBe(105))
  expect(await row.findByText('1 min 45 s')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Repos entre exercices' })).toBeInTheDocument()
  expect(screen.getByText("Avant l'exercice suivant")).toBeInTheDocument()
  expect(screen.getByText("Après la dernière série d'un exercice")).toBeInTheDocument()
  expect(screen.getByText('2 min')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Moins de repos entre exercices' }))
  await vi.waitFor(async () => expect((await db.programSessions.get('s'))?.restBetween).toBe(105))
})

test('à 0 s le repos affiche « Aucun » et − est grisé ; à 5 min + est grisé', async () => {
  await db.programSessions.add({ id: 's', name: 'Pecs', order: 0, restBetween: 300, exercises: [{ ...ex('bench', 'Développé couché'), rest: 0 }] })
  location.hash = '#/programme/mon-programme/modifier?seance=s'
  render(<Routed />)
  const row = within(await screen.findByRole('listitem'))
  expect(row.getByText('Aucun')).toBeInTheDocument()
  expect(row.getByRole('button', { name: 'Moins de repos : Développé couché' })).toBeDisabled()
  expect(row.getByRole('button', { name: 'Plus de repos : Développé couché' })).toBeEnabled()
  expect(screen.getByText('5 min')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Plus de repos entre exercices' })).toBeDisabled()
})

test('sans exercice, pas de réglage du repos entre exercices', async () => {
  await db.programSessions.add({ id: 's', name: 'Pecs', order: 0, exercises: [] })
  location.hash = '#/programme/mon-programme/modifier?seance=s'
  render(<Routed />)
  await screen.findByText("Aucun exercice pour l'instant : ajoutes-en au moins un.")
  expect(screen.queryByRole('heading', { name: 'Repos entre exercices' })).toBeNull()
})

describe('échauffement et étirements', () => {
  const m = (exerciseId: string, name: string, seconds: number) => ({ exerciseId, name, seconds, images: [] })

  test('parties Échauffement et Étirements : vides avec leur bouton', async () => {
    await db.programSessions.add({ id: 's', name: 'A', order: 0, exercises: [ex('bench-press', 'Développé couché')] })
    location.hash = '#/programme/mon-programme/modifier?seance=s'
    render(<Routed />)
    expect(await screen.findByRole('heading', { name: 'Échauffement' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Étirements' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '+ Ajouter à l’échauffement' })).toHaveAttribute('href', '#/programme/mon-programme/choisir?seance=s&bloc=echauffement')
    expect(screen.getByRole('link', { name: '+ Ajouter un étirement' })).toHaveAttribute('href', '#/programme/mon-programme/choisir?seance=s&bloc=etirements')
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(titles.indexOf('Échauffement')).toBeLessThan(titles.indexOf('Exercices'))
    expect(titles.indexOf('Exercices')).toBeLessThan(titles.indexOf('Étirements'))
  })

  test('mouvement : durée par pas, bornes grisées, déplacer et retirer', async () => {
    await db.programSessions.add({
      id: 's', name: 'A', order: 0, exercises: [ex('bench-press', 'Développé couché')],
      warmUp: [m('rowing-machine', 'Rameur', 300), m('cat-cow', 'Chat-vache', 15)],
    })
    location.hash = '#/programme/mon-programme/modifier?seance=s'
    render(<Routed />)
    expect(await screen.findByText('5 min')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Plus de temps : Rameur' }))
    await vi.waitFor(async () => expect((await db.programSessions.get('s'))!.warmUp![0].seconds).toBe(360))
    expect(await screen.findByText('6 min')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Moins de temps : Chat-vache' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Monter Rameur dans l’échauffement' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Monter Chat-vache dans l’échauffement' }))
    await vi.waitFor(async () => expect((await db.programSessions.get('s'))!.warmUp!.map((x) => x.exerciseId)).toEqual(['cat-cow', 'rowing-machine']))
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Retirer Rameur de l’échauffement' })).toBeEnabled())
    await vi.waitFor(() => expect(document.querySelector('[inert]')).toBeNull(), { timeout: 2000 })
    await userEvent.click(screen.getByRole('button', { name: 'Retirer Rameur de l’échauffement' }))
    await vi.waitFor(async () => expect((await db.programSessions.get('s'))!.warmUp!.map((x) => x.exerciseId)).toEqual(['cat-cow']))
  })
})
