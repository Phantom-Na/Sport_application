import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { footballGains } from './football'
import { addFootball } from './footballRepo'
import { match, training } from './testFootball'

beforeEach(async () => {
  await resetDb()
  // Jeudi 24 décembre, 18 h.
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const open = (query = '') => {
  location.hash = `#/programme/football/noter${query}`
  render(<Routed />)
}
const field = (name: string) => screen.getByLabelText(name)
const [MINUTES, US, THEM, GOALS, ASSISTS] = ['Temps de jeu en minutes', 'Buts de ton équipe', 'Buts de l’équipe en face', 'Tes buts', 'Tes passes décisives']
const save = () => screen.getByRole('button', { name: 'Enregistrer' })
const kind = (name: string) => within(screen.getByRole('group', { name: 'C’était' })).getByRole('button', { name })
const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const gained = () => plain(screen.getByRole('status', { name: 'Expérience gagnée' }))
const fill = async (values: Record<string, string>) => {
  for (const [name, text] of Object.entries(values)) {
    await userEvent.clear(field(name))
    if (text) await userEvent.type(field(name), text)
  }
}

test('un match : le gain s’affiche, il s’enregistre et son bilan s’ouvre', async () => {
  open()
  expect(screen.getByRole('heading', { level: 1, name: 'Noter un match' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/football')
  expect(kind('Match')).toHaveAttribute('aria-pressed', 'true')
  expect(gained()).toBe('Gagné—')
  expect(save()).toBeDisabled()
  await fill({ [MINUTES]: '90', [US]: '3', [THEM]: '1', [GOALS]: '1', [ASSISTS]: '1' })
  await waitFor(() => expect(gained()).toBe('Gagné+120 XP'))
  await userEvent.click(screen.getByRole('button', { name: 'Dur' }))
  await userEvent.click(save())
  expect(await screen.findByRole('heading', { level: 1, name: 'Match enregistré' })).toBeInTheDocument()
  const [saved] = await db.football.toArray()
  expect(saved).toEqual({ id: saved.id, date: '2026-12-24', time: '16:30', minutes: 90, match: { us: 3, them: 1, goals: 1, assists: 1 }, feeling: 'dur', weeklyGoal: 2 })
  expect(location.hash).toBe(`#/programme/football/fin?id=${saved.id}&nouveau=1&retour=%2Fprogramme%2Ffootball`)
})

test('buts et passes laissés vides : zéro ; une défaite 0 – 2 se note', async () => {
  open()
  await fill({ [MINUTES]: '70', [US]: '0', [THEM]: '2' })
  await waitFor(() => expect(gained()).toBe('Gagné+100 XP'))
  await userEvent.click(save())
  await waitFor(async () => expect((await db.football.toArray())[0]?.match).toEqual({ us: 0, them: 2, goals: 0, assists: 0 }))
})

test('un entraînement : le temps de jeu seulement, même après avoir commencé un match', async () => {
  open()
  await fill({ [MINUTES]: '75', [US]: '4', [THEM]: '1', [GOALS]: '3' })
  await userEvent.click(kind('Entraînement'))
  expect(screen.getByRole('heading', { level: 1, name: 'Noter un entraînement' })).toBeInTheDocument()
  for (const name of [US, THEM, GOALS, ASSISTS]) expect(screen.queryByLabelText(name)).toBeNull()
  await waitFor(() => expect(gained()).toBe('Gagné+100 XP'))
  await userEvent.click(save())
  expect(await screen.findByRole('heading', { level: 1, name: 'Entraînement enregistré' })).toBeInTheDocument()
  const [saved] = await db.football.toArray()
  expect(saved).toEqual({ id: saved.id, date: '2026-12-24', time: '16:45', minutes: 75, weeklyGoal: 2 })
})

test('le gain annoncé tient compte de la journée et de la semaine', async () => {
  await db.football.bulkAdd([training(22), training(24, { time: '09:00' })])
  // Le 24 est déjà compté et le bonus déjà gagné ; le 15, rien d'autre cette semaine-là.
  open('?d=2026-12-24')
  await fill({ [MINUTES]: '60', [US]: '2', [THEM]: '0', [GOALS]: '2' })
  await waitFor(() => expect(gained()).toBe('Gagné+20 XP'))
  const why = () => screen.queryByText('Une séance est déjà comptée ce jour-là.')
  expect(why()).toBeInTheDocument()
  await userEvent.clear(field('Date'))
  await userEvent.type(field('Date'), '2026-12-15')
  await waitFor(() => expect(gained()).toBe('Gagné+120 XP'))
  expect(why()).toBeNull()
})

test('deux séances notées à la même heure proposée : la seconde passe après, au bilan comme à l’annonce', async () => {
  // Un jour passé propose 12:00 à chaque séance. Le hasard des identifiants ne doit rien y changer.
  for (let i = 0; i < 6; i++) {
    await db.football.clear()
    vi.setSystemTime(Date.now() + 1000)
    const first = await addFootball({ date: '2026-12-15', time: '12:00', minutes: 60 })
    vi.setSystemTime(Date.now() + 1000)
    const second = await addFootball({ date: '2026-12-15', time: '12:00', minutes: 90, match: { us: 2, them: 1, goals: 1, assists: 0 } })
    const gains = footballGains(await db.football.toArray())
    expect([gains.get(first)!.xp, gains.get(second)!.xp]).toEqual([100, 10])
  }
})

test('une seconde séance à 12:00 un jour passé : le bilan dit la même chose que l’annonce', async () => {
  await addFootball({ date: '2026-12-15', time: '12:00', minutes: 60 })
  vi.setSystemTime(Date.now() + 60_000)
  open('?d=2026-12-15')
  await fill({ [MINUTES]: '90', [US]: '2', [THEM]: '1', [GOALS]: '1' })
  expect(field('Départ')).toHaveValue('12:00')
  await waitFor(() => expect(gained()).toBe('Gagné+10 XP'))
  await userEvent.click(save())
  await screen.findByRole('heading', { level: 1, name: 'Match enregistré' })
  expect(plain(screen.getByRole('region', { name: 'Expérience gagnée' }))).toContain('Gagné le 15 décembre+10 XP')
})

describe('fautes de frappe', () => {
  const alert = () => plain(screen.getByRole('alert'))

  test('un seul score écrit : la phrase qui dit pourquoi, une fois la frappe finie', async () => {
    open()
    await fill({ [MINUTES]: '90', [US]: '3' })
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.tab()
    await userEvent.tab()
    await userEvent.tab()
    await userEvent.tab()
    expect(alert()).toBe('Écris les deux scores, même 0.')
    expect(save()).toBeDisabled()
    await fill({ [THEM]: '0' })
    expect(save()).toBeEnabled()
  })

  test.each([
    [{ [MINUTES]: '900', [US]: '3', [THEM]: '1' }, 'Le temps de jeu est limité à 240 min.'],
    [{ [MINUTES]: '90', [US]: '1', [THEM]: '0', [GOALS]: '11' }, 'Tes buts et tes passes dépassent les buts de ton équipe.'],
    [{ [MINUTES]: '90', [GOALS]: '2' }, 'Écris les deux scores, même 0.'],
    [{ [MINUTES]: '1h30', [US]: '1', [THEM]: '0' }, 'Écris le temps de jeu en minutes, par exemple 90.'],
    [{ [MINUTES]: '90', [US]: '1', [THEM]: 'x' }, 'Écris les scores, les buts et les passes en chiffres.'],
    [{ [MINUTES]: '90', [US]: '1', [THEM]: '0', [ASSISTS]: '1,5' }, 'Écris les scores, les buts et les passes en chiffres.'],
  ])('%j', async (values, text) => {
    open()
    await fill(values)
    await userEvent.click(screen.getByRole('button', { name: 'Normal' }))
    expect(alert()).toBe(text)
    expect(gained()).toBe('Gagné—')
    expect(save()).toBeDisabled()
  })

  test('zéro minute : rien à enregistrer', async () => {
    open()
    await userEvent.click(kind('Entraînement'))
    await fill({ [MINUTES]: '0' })
    expect(save()).toBeDisabled()
  })
})

describe('corriger', () => {
  test('un match : tout est repris, l’objectif d’alors reste, retour au bilan', async () => {
    await db.football.add(match(20, 3, 1, 1, 0, { id: 'm', feeling: 'dur', weeklyGoal: 4 }))
    open('?id=m&retour=%2Faujourdhui')
    expect(await screen.findByRole('heading', { level: 1, name: 'Modifier le match' })).toBeInTheDocument()
    expect([MINUTES, US, THEM, GOALS, ASSISTS].map((n) => (field(n) as HTMLInputElement).value)).toEqual(['90', '3', '1', '1', ''])
    expect([field('Date'), field('Départ')].map((i) => (i as HTMLInputElement).value)).toEqual(['2026-12-20', '15:00'])
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/football/fin?id=m&retour=%2Faujourdhui')
    // Sans se compter elle-même deux fois.
    await waitFor(() => expect(gained()).toBe('Gagné+110 XP'))
    await fill({ [GOALS]: '2' })
    await userEvent.click(save())
    expect(await screen.findByRole('heading', { level: 1, name: 'Match du 20 décembre' })).toBeInTheDocument()
    expect(await db.football.toArray()).toEqual([{ id: 'm', date: '2026-12-20', time: '15:00', minutes: 90, match: { us: 3, them: 1, goals: 2, assists: 0 }, feeling: 'dur', weeklyGoal: 4 }])
  })

  test('changer un match en entraînement retire le score et les buts', async () => {
    await db.football.add(match(20, 3, 1, 1, 0, { id: 'm' }))
    open('?id=m')
    await screen.findByRole('heading', { level: 1, name: 'Modifier le match' })
    await waitFor(() => expect(gained()).toBe('Gagné+110 XP'))
    await userEvent.click(kind('Entraînement'))
    // Les buts retirés ne comptent plus, dès l'annonce.
    expect(gained()).toBe('Gagné+100 XP')
    await userEvent.click(save())
    await waitFor(async () => expect(await db.football.get('m')).toEqual({ id: 'm', date: '2026-12-20', time: '15:00', minutes: 90, weeklyGoal: 2 }))
  })

  test('l’annonce suit l’objectif du jour où la séance a été notée, pas celui d’aujourd’hui', async () => {
    await db.programSettings.put({ key: 'weeklyFootball', value: 5 })
    await db.football.bulkAdd([training(15, { weeklyGoal: 2 }), training(17, { id: 't', weeklyGoal: 2 })])
    open('?id=t')
    await screen.findByRole('heading', { level: 1, name: 'Modifier l’entraînement' })
    await waitFor(() => expect(gained()).toBe('Gagné+200 XP'))
  })

  test.each([
    ['match', match(20, 3, 1, 0, 0, { id: 'x' }), 'Supprimer ce match', 'Supprimer le match du dimanche 20 décembre ?'],
    ['entraînement', training(20, { id: 'x' }), 'Supprimer cet entraînement', 'Supprimer l’entraînement du dimanche 20 décembre ?'],
  ])('supprimer un %s demande d’abord', async (_, row, button, question) => {
    await db.football.add(row)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    open('?id=x')
    await userEvent.click(await screen.findByRole('button', { name: button }))
    expect(confirm).toHaveBeenCalledWith(question)
    expect(await db.football.count()).toBe(1)
    await userEvent.click(screen.getByRole('button', { name: button }))
    await waitFor(async () => expect(await db.football.count()).toBe(0))
    expect(location.hash).toBe('#/programme/football')
    confirm.mockRestore()
  })

  test('séance introuvable', async () => {
    open('?id=inconnue')
    expect(await screen.findByText('Séance introuvable.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Football' })).toHaveAttribute('href', '#/programme/football')
  })
})
