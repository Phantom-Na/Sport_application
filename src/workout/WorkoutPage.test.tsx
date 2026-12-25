import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { ProgramSession } from '../db/types'
import { resetDb } from '../test/resetDb'
import { Routed } from './testHarness'
import { currentWorkout, startWorkout } from './workoutRepo'
import { run } from '../running/testRuns'
import { kg, w } from './testWorkouts'

const ex = (id: string, name: string, sets = 3) => ({ exerciseId: id, name, sets, mode: 'poids' as const })
const BENCH = ex('bench-press', 'Développé couché', 3)

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

async function begin(session: ProgramSession) {
  await db.programSessions.put(session)
  const id = await startWorkout(session, new Date())
  location.hash = '#/programme/seance'
  return id
}
const card = () => within(screen.getByRole('region', { name: /Exercice en cours/ }))
/** Touche un bouton une fois qu'il est actif (après chaque action, la carte ignore les touchers 400 ms contre le double toucher). */
async function tap(name: string | RegExp) {
  await vi.waitFor(() => {
    expect(document.querySelector('[inert]')).toBeNull()
    expect(screen.getByRole('button', { name })).toBeEnabled()
  }, { timeout: 2000 })
  await userEvent.click(screen.getByRole('button', { name }))
}
const validate = async (n: number) => {
  await screen.findByRole('button', { name: `Valider la série ${n}` })
  await tap(`Valider la série ${n}`)
}

test('séance de 1 exercice × 3 séries validées → « Terminer » → +100 XP', async () => {
  const id = await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
  render(<Routed />)
  expect(await screen.findByRole('heading', { level: 1, name: 'Pecs' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Quitter' })).toHaveAttribute('href', '#/programme/mon-programme')
  expect(screen.getByText('Exercice 1 sur 1 · 0 / 3 séries')).toBeInTheDocument()
  expect(card().getByRole('link', { name: 'Voir la démonstration' })).toHaveAttribute('href', '#/programme/exercices?exercice=bench-press&retour=%2Fprogramme%2Fseance')
  expect(card().getByRole('textbox', { name: 'Poids' })).toHaveValue('20')
  expect(card().getByRole('textbox', { name: 'Répétitions' })).toHaveValue('10')
  await validate(1)
  await validate(2)
  await validate(3)
  expect(await screen.findByText('Toutes les séries sont faites')).toBeInTheDocument()
  await tap('Terminer la séance')
  await vi.waitFor(() => expect(location.hash).toBe(`#/programme/seance?fin=${id}`))
  expect(await screen.findByRole('heading', { level: 1, name: 'Séance terminée' })).toBeInTheDocument()
  expect(screen.getByText('+100 XP')).toBeInTheDocument()
  expect(screen.getByText('Gagné aujourd’hui')).toBeInTheDocument()
  expect(screen.getByText('Pecs · 3 séries sur 3 · 0 min')).toBeInTheDocument()
  // L'échelon, son avancée et ce qu'il reste avant le suivant.
  expect(screen.getByText('Cérès')).toBeInTheDocument()
  expect(screen.getByText('100 XP · encore 300 XP avant Pluton')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Voir tous les échelons/ })).toHaveAttribute('href', '#/programme/echelon')
  expect(screen.queryByRole('dialog')).toBeNull()
  await tap('Terminer')
  expect(location.hash).toBe('#/programme/mon-programme')
})

test('pré-rempli depuis la dernière fois ; un record → pastille et +10', async () => {
  await db.workouts.add(w(7, 'terminee', [['bench-press', [kg(60, 10), kg(60, 9)]]]))
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1)] })
  render(<Routed />)
  await screen.findByRole('region', { name: /Exercice en cours/ })
  expect(await card().findByText('La dernière fois : 60 kg × 10 · 9 — record 60 kg × 10')).toBeInTheDocument()
  expect(card().getByRole('textbox', { name: 'Poids' })).toHaveValue('60')
  await tap('Poids : plus')
  await validate(1)
  // Dernière série de l'exercice : la carte passe à la suite, l'annonce du record reste.
  expect(await screen.findByRole('status')).toHaveTextContent('Record battu : Développé couché 62,5 kg × 10')
  const doneList = within(screen.getByRole('list', { name: 'Faits' }))
  expect(doneList.getByText('62,5 kg × 10')).toBeInTheDocument()
  expect(doneList.getByText('Record')).toBeInTheDocument()
  await tap('Terminer la séance')
  expect(await screen.findByText('+110 XP')).toBeInTheDocument()
  expect(screen.getByText('Pecs · 1 série sur 1 · 0 min')).toBeInTheDocument()
  expect(screen.getByText('1 record battu')).toBeInTheDocument()
  const records = within(screen.getByRole('list', { name: 'Records battus' })).getAllByRole('listitem')
  expect(records.map((r) => r.textContent)).toEqual(['Record62,5\u00a0kg × 10Développé couché'])
})

test('record au milieu d’un exercice : pastille sur la série', async () => {
  await db.workouts.add(w(7, 'terminee', [['bench-press', [kg(60, 10)]]]))
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
  render(<Routed />)
  await screen.findByRole('region', { name: /Exercice en cours/ })
  await tap('Répétitions : plus')
  await validate(1)
  expect(await screen.findByRole('button', { name: 'Corriger la série 1 : 60 kg × 11, record' })).toHaveTextContent('Record')
})

test('une série validée se corrige en la touchant', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
  render(<Routed />)
  await validate(1)
  await screen.findByRole('button', { name: /Corriger la série 1/ })
  await tap(/Corriger la série 1/)
  await tap('Répétitions : moins')
  await tap('Enregistrer la série 1')
  await vi.waitFor(async () => expect((await currentWorkout())?.exercises[0].sets.map((s) => s.reps)).toEqual([9]))
  expect(await screen.findByRole('button', { name: /Corriger la série 1 : 20 kg × 9/ })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Valider la série 2' })).toBeInTheDocument()
})

test('« Plus tard » passe à l’exercice suivant, « + Série en plus » ajoute une série', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1), ex('dips', 'Dips', 1)] })
  render(<Routed />)
  await screen.findByRole('region', { name: /Exercice en cours/ })
  await tap('Plus tard')
  expect(await screen.findByRole('heading', { level: 2, name: 'Dips' })).toBeInTheDocument()
  const next = within(screen.getByRole('list', { name: 'Ensuite' }))
  expect(next.getByText('Développé couché')).toBeInTheDocument()
  await validate(1)
  expect(await screen.findByRole('heading', { level: 2, name: 'Développé couché' })).toBeInTheDocument()
  await tap('Rouvrir Dips')
  expect(await screen.findByRole('button', { name: 'Valider la série 2' })).toBeInTheDocument()
  await validate(2)
  await vi.waitFor(async () => expect((await currentWorkout())?.exercises.map((e) => [e.exerciseId, e.sets.length])).toEqual([['dips', 2], ['bench-press', 0]]))
})

test('« Machine indisponible » : l’exercice sort de la séance, qui compte quand même (+100 XP)', async () => {
  const id = await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1), ex('dips', 'Dips', 2)] })
  render(<Routed />)
  await screen.findByRole('region', { name: /Exercice en cours/ })
  expect(screen.getByText('Exercice 1 sur 2 · 0 / 3 séries')).toBeInTheDocument()
  await tap('Machine indisponible')
  expect(await screen.findByRole('heading', { level: 2, name: 'Dips' })).toBeInTheDocument()
  // Les séries de l'exercice sauté ne sont plus dues.
  expect(screen.getByText('Exercice 2 sur 2 · 0 / 2 séries')).toBeInTheDocument()
  const skipped = within(screen.getByRole('list', { name: 'Machine indisponible' }))
  expect(skipped.getByText('Développé couché')).toBeInTheDocument()
  expect(skipped.getByText('Pas fait')).toBeInTheDocument()
  expect(screen.queryByRole('list', { name: 'Ensuite' })).toBeNull()
  await validate(1)
  await validate(2)
  expect(await screen.findByText('Toutes les séries sont faites')).toBeInTheDocument()
  const confirm = vi.spyOn(window, 'confirm')
  await tap('Terminer la séance')
  await vi.waitFor(() => expect(location.hash).toBe(`#/programme/seance?fin=${id}`))
  expect(confirm).not.toHaveBeenCalled()
  expect(await screen.findByRole('heading', { level: 1, name: 'Séance terminée' })).toBeInTheDocument()
  expect(screen.getByText('+100 XP')).toBeInTheDocument()
  expect(screen.getByText('Pecs · 2 séries sur 2 · 0 min')).toBeInTheDocument()
  expect(screen.getByText('Machine indisponible : Développé couché')).toBeInTheDocument()
})

test('toutes les machines indisponibles, aucune série : rien n’est présenté comme fait', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1)] })
  render(<Routed />)
  expect(await screen.findByText('Exercice 1 sur 1 · 0 / 1 série')).toBeInTheDocument()
  await tap('+ Série d’échauffement')
  expect(screen.queryByRole('button', { name: 'Machine indisponible' })).toBeNull()
  await tap('Annuler')
  await tap('Machine indisponible')
  expect(await screen.findByText('Aucune série faite')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Terminer la séance' })).not.toHaveClass('primary')
})

test('« Machine indisponible » se reprend quand la machine se libère ; absent pour un exercice déjà fait', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 2), ex('dips', 'Dips', 1)] })
  render(<Routed />)
  await validate(1)
  // Ni pendant une correction, ni pendant la saisie d'un échauffement.
  await tap(/Corriger la série 1/)
  expect(screen.queryByRole('button', { name: 'Machine indisponible' })).toBeNull()
  await tap('Annuler la correction')
  await tap('Machine indisponible')
  expect(await screen.findByRole('heading', { level: 2, name: 'Dips' })).toBeInTheDocument()
  // La série faite avant que la machine soit prise reste notée.
  expect(within(screen.getByRole('list', { name: 'Machine indisponible' })).getByText('20 kg × 10')).toBeInTheDocument()
  await tap('Reprendre Développé couché')
  expect(await screen.findByRole('heading', { level: 2, name: 'Développé couché' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Valider la série 2' })).toBeInTheDocument()
  expect(screen.queryByRole('list', { name: 'Machine indisponible' })).toBeNull()
  await vi.waitFor(async () => expect((await currentWorkout())?.exercises[0]).not.toHaveProperty('unavailable'))
  await validate(2)
  await tap('Rouvrir Développé couché')
  expect(await screen.findByRole('button', { name: 'Valider la série 3' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Machine indisponible' })).toBeNull()
})

const restRegion = () => screen.queryByRole('region', { name: 'Repos' })

test('repos entre séries : part de la série validée, avec le repos de l’exercice ; rien après la dernière série', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [{ ...BENCH, rest: 150 }] })
  render(<Routed />)
  await screen.findByRole('region', { name: /Exercice en cours/ })
  expect(restRegion()).toBeNull()
  await validate(1)
  expect(await screen.findByRole('timer')).toHaveTextContent('2:30')
  expect(within(restRegion()!).getByText('Repos avant la série 2')).toBeInTheDocument()
  await validate(2)
  await validate(3)
  expect(await screen.findByText('Toutes les séries sont faites')).toBeInTheDocument()
  expect(restRegion()).toBeNull()
})

test('repos entre exercices : valeurs par défaut quand le programme n’en a pas', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1), ex('dips', 'Dips', 1)] })
  render(<Routed />)
  await validate(1)
  expect(await screen.findByRole('heading', { level: 2, name: 'Dips' })).toBeInTheDocument()
  expect(within(restRegion()!).getByText("Repos avant l'exercice suivant")).toBeInTheDocument()
  expect(within(restRegion()!).getByText('Dips')).toBeInTheDocument()
  expect(screen.getByRole('timer')).toHaveTextContent('2:00')
})

test('corriger une série pendant le repos ne relance pas le minuteur', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
  render(<Routed />)
  await validate(1)
  expect(await screen.findByRole('timer')).toHaveTextContent('1:30')
  vi.setSystemTime(new Date(2026, 11, 10, 18, 1))
  await tap(/Corriger la série 1/)
  await tap('Répétitions : moins')
  await tap('Enregistrer la série 1')
  await vi.waitFor(async () => expect((await currentWorkout())?.exercises[0].sets.map((s) => s.reps)).toEqual([9]))
  await vi.waitFor(() => expect(screen.getByRole('timer')).toHaveTextContent('0:30'))
})

test('22,5 accepté ; abc et 600 refusés (bouton désactivé, message)', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
  render(<Routed />)
  await screen.findByRole('region', { name: /Exercice en cours/ })
  const weight = card().getByRole('textbox', { name: 'Poids' })
  for (const bad of ['abc', '600']) {
    await userEvent.clear(weight)
    await userEvent.type(weight, bad)
    expect(card().getByRole('button', { name: 'Valider la série 1' })).toBeDisabled()
    await userEvent.tab()
    expect(card().getByRole('alert')).toHaveTextContent('Poids de 0 à 500 kg')
  }
  await userEvent.clear(weight)
  await userEvent.type(weight, '22,5')
  await validate(1)
  expect(await screen.findByRole('button', { name: /Corriger la série 1 : 22,5 kg × 10/ })).toBeInTheDocument()
})

test('passage de 390 à 490 XP → « Nouvel échelon » Pluton', async () => {
  // 3 séances seules dans leur semaine (objectif 7, pas de bonus) : 300 XP ; 9 records : 90 XP.
  const ten = (weight: number, improved = 10) => Array.from({ length: 10 }, (_, i): [string, ReturnType<typeof kg>[]] => [`ex${i}`, [kg(i < improved ? weight : 50, 10)]])
  await db.workouts.bulkAdd([w(-28, 'terminee', ten(50), 7), w(-21, 'terminee', ten(52.5, 9), 7), w(-14, 'terminee', [['ex0', [kg(10, 1)]]], 7)])
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1)] })
  render(<Routed />)
  await validate(1)
  await screen.findByRole('button', { name: 'Terminer la séance' })
  await tap('Terminer la séance')
  const dialog = await screen.findByRole('dialog', { name: 'Nouvel échelon !' })
  expect(within(dialog).getByText('Pluton')).toBeInTheDocument()
  expect(within(dialog).getByText('Échelon 2 sur 12')).toBeInTheDocument()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Continuer' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('heading', { level: 1, name: 'Séance terminée' })).toBeInTheDocument()
})

describe('résumé rouvert depuis le Journal', () => {
  const reopen = async (retour: string) => {
    // 400 XP d'un coup : cette séance fait passer à Pluton.
    const past = [w(7, 'terminee', undefined, 3), w(8, 'terminee', undefined, 3), w(9, 'terminee', undefined, 3)]
    await db.workouts.bulkAdd(past)
    location.hash = `#/programme/seance?fin=${past[2].id}&retour=${encodeURIComponent(retour)}`
    render(<Routed />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Séance terminée' })).toBeInTheDocument()
  }

  test('« Gagné le 9 décembre », pas de fête, retour vers le jour d’où l’on vient', async () => {
    await reopen('/aujourdhui?d=2026-12-09')
    expect(screen.getByText('Gagné le 9 décembre')).toBeInTheDocument()
    expect(screen.getByText('+200 XP')).toBeInTheDocument()
    expect(screen.getByText('Pluton')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Terminer' })).toBeNull()
    await tap('Retour')
    expect(location.hash).toBe('#/aujourdhui?d=2026-12-09')
  })

  test('l’échelon du bilan compte les courses finies avant la séance, pas celles d’après', async () => {
    await db.runs.bulkAdd([run(8, 5, 1700), run(9, 5, 1700, { time: '20:00' })])
    await reopen('/aujourdhui?d=2026-12-09')
    expect(screen.getByText(/^500 XP · encore 500 XP/)).toBeInTheDocument()
    expect(screen.getByText('+200 XP')).toBeInTheDocument()
  })

  test('une adresse de retour étrangère est ignorée', async () => {
    await reopen('https://exemple.fr/')
    await tap('Retour')
    expect(location.hash).toBe('#/programme/mon-programme')
  })
})

test('démonter puis remonter la page : les séries sont toujours là', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
  const first = render(<Routed />)
  await validate(1)
  await screen.findByRole('button', { name: /Corriger la série 1/ })
  first.unmount()
  render(<Routed />)
  expect(await screen.findByRole('button', { name: /Corriger la série 1 : 20 kg × 10/ })).toBeInTheDocument()
  expect(screen.getByText('Exercice 1 sur 1 · 1 / 3 séries')).toBeInTheDocument()
})

test('terminer avant la fin : séance enregistrée, sans les 100 XP', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
  render(<Routed />)
  await validate(1)
  vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
  await screen.findByRole('button', { name: 'Terminer la séance' })
  await tap('Terminer la séance')
  expect(await screen.findByRole('heading', { level: 1, name: 'Séance enregistrée' })).toBeInTheDocument()
  expect(screen.getByText('Séance enregistrée — termine toutes les séries pour gagner les 100 XP')).toBeInTheDocument()
  expect(screen.getByText('+0 XP')).toBeInTheDocument()
})

test('deuxième séance terminée le même jour : enregistrée, records comptés, pas les 100 XP', async () => {
  await db.workouts.add(w(10, 'terminee', undefined, 3, 9))
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1)] })
  render(<Routed />)
  await validate(1)
  await screen.findByRole('button', { name: 'Terminer la séance' })
  await tap('Terminer la séance')
  expect(await screen.findByText(/Une séance est déjà comptée aujourd’hui/)).toBeInTheDocument()
})

test('abandonner après confirmation supprime la séance en cours', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
  render(<Routed />)
  vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
  await screen.findByRole('button', { name: 'Abandonner' })
  await tap('Abandonner')
  await vi.waitFor(() => expect(location.hash).toBe('#/programme/mon-programme'))
  expect(await currentWorkout()).toBeUndefined()
})

test('sans séance en cours : un lien vers Mon programme', async () => {
  location.hash = '#/programme/seance'
  render(<Routed />)
  expect(await screen.findByText('Aucune séance en cours.')).toBeInTheDocument()
})

describe('relecture finale', () => {
  test('une valeur tapée ne passe pas à l’exercice suivant après « Plus tard »', async () => {
    await begin({ id: 'a', name: 'Jambes', order: 0, exercises: [ex('squat', 'Squat', 1), ex('curl', 'Curl', 1)] })
    render(<Routed />)
    await screen.findByRole('region', { name: /Exercice en cours/ })
    const weight = card().getByRole('textbox', { name: 'Poids' })
    await userEvent.clear(weight)
    await userEvent.type(weight, '100')
    await tap('Plus tard')
    expect(await screen.findByRole('heading', { level: 2, name: 'Curl' })).toBeInTheDocument()
    expect(card().getByRole('textbox', { name: 'Poids' })).toHaveValue('20')
  })

  test('un double toucher sur « Valider » n’enregistre qu’une série', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
    render(<Routed />)
    await userEvent.dblClick(await screen.findByRole('button', { name: 'Valider la série 1' }))
    await screen.findByRole('button', { name: 'Valider la série 2' })
    expect((await currentWorkout())?.exercises[0].sets).toHaveLength(1)
  })

  test('un double toucher sur « Plus tard » ne déplace qu’un exercice', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('a', 'A', 1), ex('b', 'B', 1), ex('c', 'C', 1)] })
    render(<Routed />)
    await screen.findByRole('region', { name: /Exercice en cours/ })
    await userEvent.dblClick(card().getByRole('button', { name: 'Plus tard' }))
    await screen.findByRole('heading', { level: 2, name: 'B' })
    expect((await currentWorkout())?.exercises.map((e) => e.exerciseId)).toEqual(['b', 'c', 'a'])
  })
})

describe('petits défauts', () => {
  test('« Terminer » sans aucune série : rien n’est enregistré et le cycle n’avance pas', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
    render(<Routed />)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
    await screen.findByRole('button', { name: 'Terminer la séance' })
    await tap('Terminer la séance')
    expect(confirm).toHaveBeenCalledWith('Aucune série notée : la séance ne sera pas enregistrée. Quitter la séance ?')
    expect(await screen.findByRole('heading', { level: 1, name: 'Mon programme' })).toBeInTheDocument()
    expect(await db.workouts.count()).toBe(0)
  })

  test('« + Série en plus » se voit et peut s’annuler', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1), ex('dips', 'Dips', 1)] })
    render(<Routed />)
    await screen.findByRole('region', { name: /Exercice en cours/ })
    expect(card().getByText('Série 1 sur 1')).toBeInTheDocument()
    await tap('+ Série en plus')
    expect(card().getByText('Série 1 sur 2')).toBeInTheDocument()
    await validate(1)
    expect(await card().findByText('Série 2 sur 2')).toBeInTheDocument()
    await tap('Retirer la série en plus')
    expect(await screen.findByRole('heading', { level: 2, name: 'Dips' })).toBeInTheDocument()
    expect((await currentWorkout())?.exercises.map((e) => e.sets.length)).toEqual([1, 0])
  })
})

describe('relecture des petits défauts', () => {
  test('une série en plus touchée par erreur se retire tout de suite', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
    render(<Routed />)
    await screen.findByRole('region', { name: /Exercice en cours/ })
    await tap('+ Série en plus')
    await tap('+ Série en plus')
    expect(card().getByText('Série 1 sur 5')).toBeInTheDocument()
    await tap('Retirer les séries en plus')
    expect(card().getByText('Série 1 sur 3')).toBeInTheDocument()
    expect(card().queryByRole('button', { name: /Retirer/ })).toBeNull()
  })

  test('un second toucher sur « Valider » juste après la mise à jour de l’écran est ignoré', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
    render(<Routed />)
    await userEvent.click(await screen.findByRole('button', { name: 'Valider la série 1' }))
    await screen.findByRole('button', { name: /Corriger la série 1/ })
    // jsdom ne bloque pas les clics sur un élément inert (le navigateur, si : voir e2e) ; on vérifie l'état de la carte.
    expect(screen.getByRole('region', { name: /Exercice en cours/ })).toHaveAttribute('inert')
    await userEvent.click(screen.getByRole('button', { name: 'Valider la série 2' }))
    expect((await currentWorkout())?.exercises[0].sets).toHaveLength(1)
    await vi.waitFor(() => expect(screen.getByRole('region', { name: /Exercice en cours/ })).not.toHaveAttribute('inert'), { timeout: 2000 })
  })
})

describe('exercices perso', () => {
  test('séance : un exercice perso montre ses notes, pas la démonstration', async () => {
    await db.customExercises.add({ id: 'perso:p1', name: 'Presse', mode: 'poids', notes: 'Siège cran 4' })
    await begin({ id: 'a', name: 'Jambes', order: 0, exercises: [ex('perso:p1', 'Presse')] })
    render(<Routed />)
    await screen.findByRole('region', { name: /Exercice en cours/ })
    expect(await card().findByText('Siège cran 4')).toBeInTheDocument()
    expect(card().queryByRole('link', { name: 'Voir la démonstration' })).toBeNull()
    await db.customExercises.update('perso:p1', { notes: 'Siège cran 5' })
    expect(await card().findByText('Siège cran 5')).toBeInTheDocument()
  })

  test('séance : exercice perso supprimé ou sans notes → ni notes ni démonstration', async () => {
    await db.customExercises.add({ id: 'perso:bare', name: 'Rameur', mode: 'poids' })
    await begin({ id: 'a', name: 'Jambes', order: 0, exercises: [ex('perso:gone', 'Disparu'), ex('perso:bare', 'Rameur')] })
    render(<Routed />)
    await screen.findByRole('region', { name: 'Exercice en cours : Disparu' })
    expect(card().queryByRole('link', { name: 'Voir la démonstration' })).toBeNull()
    expect(document.querySelector('.exercise-notes')).toBeNull()
    await tap('Plus tard')
    await screen.findByRole('region', { name: 'Exercice en cours : Rameur' })
    expect(card().queryByRole('link', { name: 'Voir la démonstration' })).toBeNull()
    expect(document.querySelector('.exercise-notes')).toBeNull()
  })
})

describe('séries d’échauffement', () => {
  test('série d’échauffement : hors séries et records, puis retour à la série 1', async () => {
    await db.workouts.add(w(8, 'terminee', [['bench-press', [kg(60, 10)]]]))
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
    render(<Routed />)
    await tap('+ Série d’échauffement')
    expect(card().getByText('Échauffement 1')).toBeInTheDocument()
    expect(card().getByText('la moitié de ta série 1')).toBeInTheDocument()
    expect(card().getByText('Ne compte ni dans les séries ni dans les records.')).toBeInTheDocument()
    expect(card().getByRole('textbox', { name: 'Poids' })).toHaveValue('30')
    await userEvent.clear(card().getByRole('textbox', { name: 'Poids' }))
    await userEvent.type(card().getByRole('textbox', { name: 'Poids' }), '100')
    await tap('Valider l’échauffement 1')
    expect(await screen.findByRole('button', { name: 'Corriger l’échauffement 1 : 100 kg × 10' })).toBeInTheDocument()
    expect(screen.getByText('Exercice 1 sur 1 · 0 / 3 séries')).toBeInTheDocument()
    expect(screen.queryByText(/Record battu/)).toBeNull()
    expect(card().getByRole('textbox', { name: 'Poids' })).toHaveValue('60')
    await tap('+ Série d’échauffement')
    expect(card().getByText('comme l’échauffement 1')).toBeInTheDocument()
    await tap('Annuler')
    await validate(1)
    await screen.findByRole('button', { name: 'Valider la série 2' })
    expect(screen.queryByRole('button', { name: '+ Série d’échauffement' })).toBeNull()
    const exo = (await currentWorkout())!.exercises[0]
    expect(exo.warmUpSets).toHaveLength(1)
    expect(exo.sets).toHaveLength(1)
  })

  test('échauffement : corriger puis retirer', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
    render(<Routed />)
    await tap('+ Série d’échauffement')
    await tap('Valider l’échauffement 1')
    await tap(/^Corriger l’échauffement 1/)
    await userEvent.clear(card().getByRole('textbox', { name: 'Répétitions' }))
    await userEvent.type(card().getByRole('textbox', { name: 'Répétitions' }), '5')
    await tap('Enregistrer l’échauffement 1')
    expect(await screen.findByRole('button', { name: 'Corriger l’échauffement 1 : 10 kg × 5' })).toBeInTheDocument()
    await tap(/^Corriger l’échauffement 1/)
    await tap('Retirer cet échauffement')
    await vi.waitFor(async () => expect((await currentWorkout())!.exercises[0].warmUpSets).toEqual([]))
    expect(await screen.findByRole('button', { name: 'Valider la série 1' })).toBeInTheDocument()
  })

  test('pas d’échauffement pour un exercice noté en durée', async () => {
    await begin({ id: 'a', name: 'Gainage', order: 0, exercises: [{ exerciseId: 'plank', name: 'Planche', sets: 3, mode: 'duree' }] })
    render(<Routed />)
    await screen.findByRole('button', { name: 'Valider la série 1' })
    expect(screen.queryByRole('button', { name: '+ Série d’échauffement' })).toBeNull()
  })

  test('la fois suivante : série 1 comme la dernière série de travail, échauffement comme le dernier échauffement', async () => {
    const past = w(8, 'terminee', [['bench-press', [kg(60, 10)]]])
    past.exercises[0].warmUpSets = [kg(40, 10)]
    await db.workouts.add(past)
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
    render(<Routed />)
    await screen.findByRole('region', { name: /Exercice en cours/ })
    expect(await card().findByRole('textbox', { name: 'Poids' })).toHaveValue('60')
    expect(card().getByText(/^La dernière fois : 60 kg × 10/)).toBeInTheDocument()
    await tap('+ Série d’échauffement')
    expect(card().getByRole('textbox', { name: 'Poids' })).toHaveValue('40')
    expect(card().getByText('comme la dernière fois')).toBeInTheDocument()
  })
})

describe('relecture : échauffement et double toucher', () => {
  const TWO = [ex('bench-press', 'Développé couché', 2), ex('dips', 'Dips', 1)]

  test('« Annuler » l’échauffement puis un second toucher sur « Plus tard » : l’exercice reste à sa place', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: TWO })
    render(<Routed />)
    await tap('+ Série d’échauffement')
    await userEvent.click(await screen.findByRole('button', { name: 'Annuler' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Plus tard' }))
    await new Promise((r) => setTimeout(r, 50))
    expect((await currentWorkout())!.exercises.map((e) => e.exerciseId)).toEqual(['bench-press', 'dips'])
  })

  test('« Annuler la correction » d’un échauffement puis « Plus tard » aussitôt : l’exercice reste à sa place', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: TWO })
    render(<Routed />)
    await tap('+ Série d’échauffement')
    await tap('Valider l’échauffement 1')
    await tap(/^Corriger l’échauffement 1/)
    await userEvent.click(await screen.findByRole('button', { name: 'Annuler la correction' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Plus tard' }))
    await new Promise((r) => setTimeout(r, 50))
    expect((await currentWorkout())!.exercises.map((e) => e.exerciseId)).toEqual(['bench-press', 'dips'])
  })
})

describe('échauffement et étirements de séance', () => {
  const mv = (exerciseId: string, name: string) => ({ exerciseId, name, seconds: 30, images: [] })

  test('échauffement de séance avant la première série, puis étirements avant Terminer', async () => {
    await begin({
      id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1)],
      warmUp: [mv('high-knees', 'Montées de genoux'), mv('cat-cow', 'Chat-vache')],
      stretches: [mv('doorway-chest-stretch', 'Étirement des pectoraux')],
    })
    render(<Routed />)
    expect(await screen.findByText('Échauffement · 1 sur 2')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Échauffement : Montées de genoux' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: /Exercice en cours/ })).toBeNull()
    expect(within(screen.getByRole('list', { name: 'Ensuite' })).getByText('Développé couché')).toBeInTheDocument()
    await tap('Passer')
    expect(await screen.findByText('Échauffement · 2 sur 2')).toBeInTheDocument()
    await tap('Passer l’échauffement')
    await validate(1)
    expect(await screen.findByText('Étirements · 1 sur 1')).toBeInTheDocument()
    await tap('Démarrer')
    await tap('C’est fait')
    expect(await screen.findByText('Toutes les séries sont faites')).toBeInTheDocument()
    await tap('Terminer la séance')
    expect(await screen.findByText('Échauffement : 0 sur 2 · Étirements : 1 sur 1')).toBeInTheDocument()
    expect(screen.getByText('+100 XP')).toBeInTheDocument()
  })

  test('« Passer » touché deux fois vite : un seul mouvement passé', async () => {
    await begin({
      id: 'a', name: 'Pecs', order: 0, exercises: [BENCH],
      warmUp: [mv('a', 'A'), mv('b', 'B'), mv('c', 'C')],
    })
    render(<Routed />)
    await userEvent.dblClick(await screen.findByRole('button', { name: 'Passer' }))
    expect(await screen.findByText('Échauffement · 2 sur 3')).toBeInTheDocument()
    expect((await currentWorkout())!.warmUp!.map((m) => m.status)).toEqual(['passe', undefined, undefined])
  })

  test('« Démarrer » touché deux fois vite : le compte part, le mouvement n’est pas fini', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH], warmUp: [{ ...mv('rowing-machine', 'Rameur'), seconds: 300 }, mv('b', 'B')] })
    render(<Routed />)
    await userEvent.dblClick(await screen.findByRole('button', { name: 'Démarrer' }))
    expect(screen.getByRole('button', { name: 'C’est fait' })).toBeInTheDocument()
    expect(screen.getByText('Échauffement · 1 sur 2')).toBeInTheDocument()
    expect((await currentWorkout())!.warmUp!.map((m) => m.status)).toEqual([undefined, undefined])
  })

  test('Terminer pendant les étirements : rien de plus demandé, séance terminée', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1)], stretches: [mv('x', 'X')] })
    render(<Routed />)
    await validate(1)
    expect(await screen.findByText('Étirements · 1 sur 1')).toBeInTheDocument()
    const confirm = vi.spyOn(window, 'confirm')
    await tap('Terminer la séance')
    expect(await screen.findByRole('heading', { level: 1, name: 'Séance terminée' })).toBeInTheDocument()
    expect(confirm).not.toHaveBeenCalled()
    expect(screen.getByText('Étirements : 0 sur 1')).toBeInTheDocument()
  })

  test('séance sans échauffement ni étirements : comme avant, pas de ligne à l’écran de fin', async () => {
    await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1)] })
    render(<Routed />)
    expect(await screen.findByRole('region', { name: /Exercice en cours/ })).toBeInTheDocument()
    await validate(1)
    await tap('Terminer la séance')
    expect(await screen.findByRole('heading', { level: 1, name: 'Séance terminée' })).toBeInTheDocument()
    expect(screen.queryByText(/Échauffement :|Étirements :/)).toBeNull()
  })
})
