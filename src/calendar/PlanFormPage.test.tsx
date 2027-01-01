import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ROUTES, useHashRoute } from '../app/router'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { WorkoutModule } from '../workout/WorkoutModule'
import { plan } from './testPlans'

beforeEach(async () => {
  await resetDb()
  // Jeudi 10 décembre 2026, midi.
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 12), toFake: ['Date'] })
  location.hash = ''
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const App = () => <WorkoutModule {...useHashRoute()} />
const open = async (query = '') => {
  location.hash = `${ROUTES.planForm}${query}`
  render(<App />)
  await waitFor(() => expect(screen.getByRole('main')).not.toHaveAttribute('aria-busy'))
}
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const day = () => screen.getByLabelText('Jour')
const put = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const kept = async () => (await db.plans.orderBy('date').toArray()).map(({ id: _, ...rest }) => rest)
const landed = (hash: string) => waitFor(() => expect(location.hash).toBe(`#${hash}`))

describe('prévoir', () => {
  test('aucun sport n’est choisi d’office ; aujourd’hui, 18 h, 1 h sont proposés', async () => {
    await open()
    expect(screen.getByRole('heading', { level: 1, name: 'Prévoir' })).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Sport' })).getAllByRole('button', { pressed: false })).toHaveLength(5)
    expect(day()).toHaveValue('2026-12-10')
    expect(screen.getByLabelText('Début')).toHaveValue('18:00')
    expect(screen.getByLabelText('Durée')).toHaveDisplayValue(/^1\sh\s00$/)
    expect(screen.getByRole('button', { name: 'Choisis un sport' })).toBeDisabled()
  })

  test('chaque jeudi de 19 h à 20 h 30, puis le calendrier s’ouvre sur ce jour, dans la même vue', async () => {
    await open('?vue=semaine&d=2026-12-24')
    await press('Football')
    put('Début', '19:00')
    await userEvent.selectOptions(screen.getByLabelText('Durée'), '90')
    await userEvent.click(screen.getByRole('switch', { name: /Chaque jeudi/ }))
    await press('Prévoir jusqu’à 20:30')
    await landed(`${ROUTES.calendar}?vue=semaine&d=2026-12-24`)
    expect(await kept()).toEqual([{ sport: 'football', date: '2026-12-24', time: '19:00', minutes: 90, weekly: true }])
  })

  test('une seule fois, un autre jour que celui d’où l’on vient', async () => {
    await open('?d=2026-12-24')
    await press('Vélo')
    put('Jour', '2026-12-13')
    await press(/^Prévoir jusqu’à 19:00/)
    await landed(`${ROUTES.calendar}?d=2026-12-13`)
    expect(await kept()).toEqual([{ sport: 'velo', date: '2026-12-13', time: '18:00', minutes: 60 }])
  })

  test('depuis un jour passé, c’est aujourd’hui qui est proposé ; un jour passé est refusé', async () => {
    await open('?d=2026-12-08')
    expect(day()).toHaveValue('2026-12-10')
    expect(day()).toHaveAttribute('min', '2026-12-10')
    await press('Course à pied')
    put('Jour', '2026-12-09')
    expect(screen.getByRole('alert')).toHaveTextContent('Choisis un jour à partir d’aujourd’hui.')
    expect(screen.getByRole('button', { name: /^Prévoir/ })).toBeDisabled()
  })

  test('sans jour ou sans heure, rien ne s’enregistre', async () => {
    await open()
    await press('Course à pied')
    put('Début', '')
    expect(screen.getByRole('button', { name: 'Choisis l’heure du début' })).toBeDisabled()
    put('Début', '07:00')
    put('Jour', '')
    expect(screen.getByRole('switch', { name: /Chaque semaine/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Choisis un jour' })).toBeDisabled()
  })

  test('toucher deux fois ne prévoit qu’une fois', async () => {
    await open()
    await press('Natation')
    await userEvent.dblClick(screen.getByRole('button', { name: /^Prévoir/ }))
    await landed(ROUTES.calendar)
    expect(await db.plans.count()).toBe(1)
  })

  test('Retour ramène au jour d’où l’on vient', async () => {
    await open('?vue=semaine&d=2026-12-24')
    expect(screen.getByRole('link', { name: /Retour/ })).toHaveAttribute('href', `#${ROUTES.calendar}?vue=semaine&d=2026-12-24`)
  })
})

describe('modifier', () => {
  const once = plan(24, 'velo', '09:30', { id: 'once', minutes: 90 })
  const weekly = plan(10, 'football', '19:00', { id: 'foot', minutes: 90, weekly: true })

  test('prévu une fois : tout se change, rien à choisir de plus', async () => {
    await db.plans.add(once)
    await open('?d=2026-12-24&id=once')
    expect(screen.getByRole('heading', { level: 1, name: 'Modifier' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vélo', pressed: true })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Changer' })).toBeNull()
    put('Début', '10:00')
    await press('Enregistrer')
    await landed(`${ROUTES.calendar}?d=2026-12-24`)
    expect(await kept()).toEqual([{ sport: 'velo', date: '2026-12-24', time: '10:00', minutes: 90 }])
  })

  test('chaque semaine : ce jour-là seulement, c’est le choix de départ', async () => {
    await db.plans.add(weekly)
    await open('?d=2026-12-24&id=foot')
    expect(day()).toHaveValue('2026-12-24')
    expect(screen.getByRole('button', { name: 'Ce jour-là', pressed: true })).toBeInTheDocument()
    expect(screen.queryByRole('switch')).toBeNull()
    put('Début', '20:00')
    await press('Enregistrer')
    await landed(`${ROUTES.calendar}?d=2026-12-24`)
    expect(await kept()).toMatchObject([{ date: '2026-12-10', time: '19:00', skipped: ['2026-12-24'] }, { date: '2026-12-24', time: '20:00' }])
  })

  test('chaque semaine : lui et les suivants', async () => {
    await db.plans.add(weekly)
    await open('?d=2026-12-24&id=foot')
    await press('Et les suivants')
    expect(screen.getByRole('switch', { name: /Chaque jeudi/ })).toBeChecked()
    put('Début', '20:00')
    await press('Enregistrer')
    await landed(`${ROUTES.calendar}?d=2026-12-24`)
    expect(await kept()).toMatchObject([{ time: '19:00', until: '2026-12-23' }, { date: '2026-12-24', time: '20:00', weekly: true }])
  })

  test('supprimer demande d’abord, et dit ce qui part', async () => {
    await db.plans.add(weekly)
    await open('?d=2026-12-24&id=foot')
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await press('Supprimer ce jour-là')
    expect(ask).toHaveBeenLastCalledWith('Supprimer l’entraînement prévu le jeudi 24 décembre ?')
    expect(await db.plans.get('foot')).toEqual(weekly)
    await press('Et les suivants')
    ask.mockReturnValue(true)
    // Le garde contre le double toucher se relâche.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Supprimer ce jour-là et les suivants' })).toBeEnabled())
    await press('Supprimer ce jour-là et les suivants')
    expect(ask).toHaveBeenLastCalledWith('Supprimer l’entraînement de chaque semaine, à partir du jeudi 24 décembre ?')
    await landed(`${ROUTES.calendar}?d=2026-12-24`)
    expect(await kept()).toMatchObject([{ date: '2026-12-10', until: '2026-12-23' }])
  })

  test('un entraînement prévu et pas fait peut garder son jour, ou en prendre un autre', async () => {
    await db.plans.add(plan(8, 'course', '08:00', { id: 'missed' }))
    await open('?d=2026-12-08&id=missed')
    expect(day()).toHaveValue('2026-12-08')
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled()
    put('Jour', '2026-12-09')
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
    put('Jour', '2026-12-12')
    await press('Enregistrer')
    await landed(`${ROUTES.calendar}?d=2026-12-12`)
    expect(await kept()).toMatchObject([{ date: '2026-12-12' }])
  })

  test('répéter un entraînement prévu et pas fait ne remplit pas le passé : il faut un jour à partir d’aujourd’hui', async () => {
    await db.plans.add(plan(1, 'course', '08:00', { id: 'missed' }))
    await open('?d=2026-12-01&id=missed')
    await userEvent.click(screen.getByRole('switch', { name: /Chaque mardi/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choisis un jour à partir d’aujourd’hui.')
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
    put('Jour', '2026-12-15')
    await press('Enregistrer')
    await landed(`${ROUTES.calendar}?d=2026-12-15`)
    expect(await kept()).toMatchObject([{ date: '2026-12-15', weekly: true }])
  })

  test.each(['?d=2026-12-24&id=parti', '?d=2026-12-25&id=foot', '?d=2026-12-17&id=foot'])('introuvable : %s', async (query) => {
    await db.plans.add({ ...weekly, skipped: ['2026-12-17'] })
    await open(query)
    expect(screen.getByText('Entraînement introuvable.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Calendrier' })).toHaveAttribute('href', `#${ROUTES.calendar}`)
  })
})
