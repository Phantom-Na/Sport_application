import { render, screen, within } from '@testing-library/react'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { ROUTES } from '../app/router'
import { WorkoutModule } from './WorkoutModule'
import { kg, w } from './testWorkouts'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 12), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const list = () => render(<WorkoutModule path={ROUTES.progression} params={new URLSearchParams()} />)
const detail = (query: string) => render(<WorkoutModule path={ROUTES.progressionExercise} params={new URLSearchParams(query)} />)

const threeSessions = () =>
  db.workouts.bulkAdd([
    w(1, 'terminee', [['bench', [kg(10, 10)]]]),
    w(3, 'terminee', [['bench', [kg(15, 10)]], ['squat', [kg(40, 10)]]]),
    w(5, 'terminee', [['bench', [kg(20, 10)]]]),
  ])

test('aucune séance finie : invitation vers Mon programme', async () => {
  await db.workouts.add(w(9, 'en-cours', [['bench', [kg(10, 10)]]]))
  list()
  expect(screen.getByRole('heading', { level: 1, name: 'Progression' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/musculation')
  expect(await screen.findByText("Aucune séance terminée pour l'instant.")).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Mon programme' })).toHaveAttribute('href', '#/programme/mon-programme')
})

test('liste : départ → maintenant et écart', async () => {
  await threeSessions()
  list()
  const rows = within(await screen.findByRole('list', { name: 'Exercices suivis' })).getAllByRole('link')
  expect(rows).toHaveLength(2)
  expect(rows[0]).toHaveTextContent('bench')
  expect(rows[0]).toHaveTextContent('10 kg → 20 kg')
  expect(rows[0]).toHaveTextContent('+10 kg ▲')
  expect(rows[0]).toHaveAttribute('href', '#/programme/progression/exercice?id=bench&mode=poids')
  // VoiceOver : « de 10 kg à 20 kg », sans lire la flèche.
  // (jsdom colle les morceaux du nom sans espace ; le navigateur les sépare : on ne vérifie que le contenu.)
  expect(rows[0]).toHaveAccessibleName(expect.stringContaining('de 10 kg à 20 kg'))
  expect(rows[0]).not.toHaveAccessibleName(expect.stringContaining('→'))
  expect(rows[1]).toHaveTextContent('squat')
  expect(rows[1]).toHaveTextContent('40 kg · première séance')
})

test('liste : baisse et stable', async () => {
  await db.workouts.bulkAdd([
    w(1, 'terminee', [['bench', [kg(22.5, 10)]], ['row', [kg(30, 10)]]]),
    w(2, 'terminee', [['bench', [kg(20, 10)]], ['row', [kg(30, 8)]]]),
  ])
  list()
  const rows = within(await screen.findByRole('list', { name: 'Exercices suivis' })).getAllByRole('link')
  expect(rows[0]).toHaveTextContent('−2,5 kg ▼')
  expect(rows[1]).toHaveTextContent('30 kg → 30 kg')
  expect(rows[1]).toHaveTextContent('Stable')
  expect(rows[1]).not.toHaveTextContent(/[▲▼]/)
})

test('détail : phrases, courbe, record et séances', async () => {
  await threeSessions()
  detail('id=bench&mode=poids')
  expect(await screen.findByText('Tu as commencé à 10 kg le 1er décembre.')).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: 'bench' })).toBeInTheDocument()
  expect(screen.getByText('Tu es maintenant à 20 kg : +10 kg (+100 %).')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'De 10 kg à 20 kg en 3 séances' })).toBeInTheDocument()
  expect(screen.getByText('Record : 20 kg × 10')).toBeInTheDocument()
  const sessions = within(screen.getByRole('list', { name: 'Séances' })).getAllByRole('listitem')
  expect(sessions.map((li) => li.textContent)).toEqual([
    expect.stringContaining('5 déc.'),
    expect.stringContaining('3 déc.'),
    expect.stringContaining('1er déc.'),
  ])
  expect(sessions[0]).toHaveTextContent('20 kg × 10')
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/progression')
})

test('détail d’une seule séance : pas de courbe, invitation à refaire', async () => {
  await threeSessions()
  detail('id=squat&mode=poids')
  expect(await screen.findByText('Tu as commencé à 40 kg le 3 décembre.')).toBeInTheDocument()
  expect(screen.getByText('Refais-le une fois pour voir ta progression.')).toBeInTheDocument()
  expect(screen.queryByRole('img')).toBeNull()
})

test('courbe plate et départ à 0 kg : ni NaN ni Infinity', async () => {
  await db.workouts.bulkAdd([1, 2, 3].map((d) => w(d, 'terminee', [['dips', [kg(0, 8)]]])))
  const { container } = detail('id=dips&mode=poids')
  expect(await screen.findByText('Tu es maintenant à 0 kg : stable.')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'De 0 kg à 0 kg en 3 séances' })).toBeInTheDocument()
  expect(container.textContent).not.toContain('%')
  expect(container.innerHTML).not.toMatch(/NaN|Infinity/)
})

test('150 séances : un seul tracé', async () => {
  await db.workouts.bulkAdd(Array.from({ length: 150 }, (_, i) => w(i - 140, 'terminee', [['bench', [kg(5 + i * 0.5, 5)]]])))
  const { container } = detail('id=bench&mode=poids')
  expect(await screen.findByRole('img', { name: 'De 5 kg à 79,5 kg en 150 séances' })).toBeInTheDocument()
  const lines = container.querySelectorAll('polyline')
  expect(lines).toHaveLength(1)
  expect(lines[0].getAttribute('points')!.split(' ')).toHaveLength(150)
  expect(container.innerHTML).not.toMatch(/NaN|Infinity/)
  expect(within(screen.getByRole('list', { name: 'Séances' })).getAllByRole('listitem')).toHaveLength(150)
})

test('adresse inconnue : message et retour', async () => {
  await threeSessions()
  const { unmount } = detail('id=inconnu&mode=poids')
  expect(await screen.findByText('Pas de séance enregistrée pour cet exercice.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/progression')
  unmount()
  detail('id=bench')
  expect(await screen.findByText('Pas de séance enregistrée pour cet exercice.')).toBeInTheDocument()
})

test('axe gauche : libellés longs ancrés au bord, la courbe commence après eux', async () => {
  await db.workouts.bulkAdd([w(1, 'terminee', [['plank', [{ seconds: 45, at: '' }], 'duree']]), w(2, 'terminee', [['plank', [{ seconds: 90, at: '' }], 'duree']])])
  const { container } = detail('id=plank&mode=duree')
  await screen.findByRole('img', { name: 'De 45 secondes à 1 minute 30 secondes en 2 séances' })
  const labels = [...container.querySelectorAll('text.axis.level')]
  expect(labels.map((t) => t.textContent)).toEqual(['1 min 30 s', '45 s'])
  for (const t of labels) {
    expect(t.getAttribute('x')).toBe('0')
    expect(t.getAttribute('text-anchor')).toBe('start')
  }
  const firstX = Number(container.querySelector('polyline')!.getAttribute('points')!.split(',')[0])
  expect(firstX).toBeGreaterThanOrEqual(64)
})

test('détail en répétitions sans pourcentage : un seul point final', async () => {
  // Anciennes séries sans répétitions notées : départ à 0.
  await db.workouts.bulkAdd([w(1, 'terminee', [['pullup', [{ at: '' }], 'reps']]), w(2, 'terminee', [['pullup', [{ reps: 4, at: '' }], 'reps']])])
  detail('id=pullup&mode=reps')
  expect(await screen.findByText('Tu es maintenant à 4 rép. : +4 rép.')).toBeInTheDocument()
})

test('VoiceOver : répétitions en toutes lettres dans la liste et la courbe', async () => {
  await db.workouts.bulkAdd([w(1, 'terminee', [['pullup', [{ reps: 4, at: '' }], 'reps']]), w(2, 'terminee', [['pullup', [{ reps: 9, at: '' }], 'reps']])])
  const { unmount } = list()
  const [row] = within(await screen.findByRole('list', { name: 'Exercices suivis' })).getAllByRole('link')
  expect(row).toHaveAccessibleName(expect.stringContaining('de 4 répétitions à 9 répétitions'))
  expect(row).toHaveAccessibleName(expect.stringContaining('+5 répétitions'))
  expect(row).not.toHaveAccessibleName(expect.stringContaining('rép.'))
  unmount()
  detail('id=pullup&mode=reps')
  expect(await screen.findByRole('img', { name: 'De 4 répétitions à 9 répétitions en 2 séances' })).toBeInTheDocument()
})

test('axe gauche : une durée de plus de 100 minutes ne chevauche pas la courbe', async () => {
  await db.workouts.bulkAdd([w(1, 'terminee', [['plank', [{ seconds: 45, at: '' }], 'duree']]), w(2, 'terminee', [['plank', [{ seconds: 6030, at: '' }], 'duree']])])
  const { container } = detail('id=plank&mode=duree')
  await screen.findByRole('img')
  expect(container.querySelector('text.axis.level')!.textContent).toBe('100 min 30 s')
  // 12 caractères à environ 6 unités chacun, plus un écart avant le premier point.
  const firstX = Number(container.querySelector('polyline')!.getAttribute('points')!.split(',')[0])
  expect(firstX).toBeGreaterThanOrEqual(80)
})

describe('exercices perso', () => {
  const persoSessions = () => {
    const done = [w(1, 'terminee', [['perso:p1', [kg(10, 10)]]]), w(3, 'terminee', [['perso:p1', [kg(20, 10)]]])]
    for (const x of done) x.exercises[0].name = 'A'
    return db.workouts.bulkAdd(done)
  }
  const rowName = async () => (await screen.findByRole('list', { name: 'Exercices suivis' })).querySelector('strong')?.textContent

  test('Progression : le nom actuel d’un exercice perso', async () => {
    await persoSessions()
    await db.customExercises.add({ id: 'perso:p1', name: 'B', mode: 'poids' })
    const first = list()
    await vi.waitFor(async () => expect(await rowName()).toBe('B'))
    expect(within(screen.getByRole('list', { name: 'Exercices suivis' })).getByRole('link')).toHaveAttribute('href', `#${ROUTES.progressionExercise}?id=perso%3Ap1&mode=poids`)
    first.unmount()
    const second = detail('id=perso%3Ap1&mode=poids')
    expect(await screen.findByRole('heading', { level: 1, name: 'B' })).toBeInTheDocument()
    second.unmount()
    await db.customExercises.delete('perso:p1')
    list()
    await vi.waitFor(async () => expect(await rowName()).toBe('A'))
  })
})
