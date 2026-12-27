import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import type { DuelPause } from '../db/types'
import { resetDb } from '../test/resetDb'
import { Routed } from '../workout/testHarness'
import { heldDay, heldDays } from './testDuel'

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2027, 1, 14, 18), toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const plain = (el: Element) => el.textContent!.replace(/[\u00a0\u202f]/g, ' ')
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const box = (name: string | RegExp) => screen.getByRole('checkbox', { name })
const hero = () => plain(screen.getByRole('region', { name: 'Le jour' }))
const versus = () => plain(screen.getByRole('group', { name: 'Jours tenus' }))
const seed = async (rival?: string, pauses: DuelPause[] = []) => db.duel.put({ id: 'pompes', rival, pauses })
const open = async (query = '') => {
  location.hash = `#/programme/defi${query}`
  const view = render(<Routed />)
  await waitFor(() => expect(screen.getByRole('main')).not.toHaveAttribute('aria-busy'))
  return view
}
const toucher = (container: HTMLElement, date: string) => fireEvent.click(container.querySelector(`[data-date="${date}"]`)!)

describe('aujourd’hui', () => {
  test('le numéro du jour, ce qui est fait et ce qui reste', async () => {
    await db.duelDays.bulkAdd([...heldDays('2027-02-13'), { date: '2027-02-14', sets: [20], videoReceived: true }])
    await seed('Sam')
    await open()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('365 pompes')
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme')
    expect(hero()).toContain('Jour 45 sur 365 dimanche 14 février')
    expect(plain(screen.getByRole('status'))).toBe('20 / 45 pompes')
    expect(versus()).toBe('Toi 44 jours Sam 45 jours')
    expect(plain(screen.getByRole('region', { name: 'L’année' }))).toContain('1 010 pompes sur 66 795')
    expect(screen.queryByText(/à vérifier/, { selector: 'a *' })).toBeNull()
  })

  test('noter des séries, en annuler une, puis tout finir', async () => {
    await open()
    const status = screen.getByRole('status')
    expect(screen.queryByRole('button', { name: 'Annuler la dernière série' })).toBeNull()
    await userEvent.click(button('+20'))
    await userEvent.click(button('+5'))
    await waitFor(() => expect(plain(status)).toBe('25 / 45 pompes'))
    await userEvent.click(button('Annuler la dernière série'))
    await waitFor(() => expect(plain(status)).toBe('20 / 45 pompes'))
    await userEvent.click(button('Tout est fait'))
    await waitFor(() => expect(plain(status)).toBe('45 / 45 pompes'))
    expect(button(/45.pompes faites/)).toBeDisabled()
    expect(button('+5')).toBeDisabled()
    expect((await db.duelDays.get('2027-02-14'))?.sets).toEqual([20, 25])
    await userEvent.click(button('Annuler la dernière série'))
    await waitFor(() => expect(button('Tout est fait')).toBeEnabled())
  })

  test('les deux vidéos se cochent et se décochent ; la journée devient tenue', async () => {
    await db.duelDays.add({ date: '2027-02-14', sets: [45] })
    await seed('Sam')
    await open()
    expect(versus()).toBe('Toi 0 jour Sam 0 jour')
    await userEvent.click(box(/^Ma vidéo est envoyée/))
    await userEvent.click(box(/^Vidéo de Sam reçue/))
    await waitFor(() => expect(versus()).toBe('Toi 1 jour Sam 1 jour'))
    expect(box(/^Ma vidéo est envoyée/)).toBeChecked()
    await userEvent.click(box(/^Vidéo de Sam reçue/))
    await waitFor(() => expect(versus()).toBe('Toi 1 jour Sam 0 jour'))
  })

  test('« Ma vidéo est envoyée » attend toutes les pompes, mais se décoche toujours', async () => {
    await db.duelDays.add({ date: '2027-02-14', sets: [20] })
    await seed('Sam')
    await open()
    expect(box(/^Ma vidéo est envoyée après tes pompes$/)).toBeDisabled()
    expect(box(/^Vidéo de Sam reçue/)).toBeEnabled()
    await userEvent.click(button('Tout est fait'))
    await waitFor(() => expect(box(/^Ma vidéo est envoyée avant 23.h.59$/)).toBeEnabled())
    await userEvent.click(box(/^Ma vidéo est envoyée/))
    await waitFor(() => expect(box(/^Ma vidéo est envoyée/)).toBeChecked())
    await userEvent.click(button('Annuler la dernière série'))
    await waitFor(() => expect(plain(screen.getByRole('status'))).toBe('20 / 45 pompes'))
    await userEvent.click(box(/^Ma vidéo est envoyée/))
    await waitFor(() => expect(box(/^Ma vidéo est envoyée/)).not.toBeChecked())
    expect(box(/^Ma vidéo est envoyée/)).toBeDisabled()
  })

  test('le premier jour, au singulier', async () => {
    vi.setSystemTime(new Date(2027, 0, 1, 9))
    await open()
    expect(plain(screen.getByRole('status'))).toBe('0 / 1 pompe')
    await userEvent.click(button('+5'))
    await waitFor(() => expect(button(/1.pompe faite$/)).toBeDisabled())
    expect(button('Jour précédent')).toBeDisabled()
    expect(button('Jour suivant')).toBeDisabled()
  })
})

describe('le prénom de l’autre', () => {
  test('sans prénom : « l’autre », et la case pour l’écrire', async () => {
    await open()
    expect(box(/^Vidéo de l’autre reçue/)).toBeInTheDocument()
    expect(versus()).toContain('L’autre')
    expect(button('Enregistrer')).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Prénom de l’autre'), ' Sam ')
    await userEvent.click(button('Enregistrer'))
    expect(await screen.findByRole('checkbox', { name: /^Vidéo de Sam reçue/ })).toBeInTheDocument()
    expect(screen.queryByLabelText('Prénom de l’autre')).toBeNull()
  })

  test('se corrige en bas de page ; « d’ » devant une voyelle', async () => {
    await seed('Sam')
    await open()
    await userEvent.click(button(/^Contre Sam/))
    const field = screen.getByLabelText('Prénom de l’autre')
    expect(field).toHaveValue('Sam')
    await userEvent.clear(field)
    await userEvent.type(field, 'Élie')
    await userEvent.click(button('Enregistrer'))
    expect(await screen.findByRole('checkbox', { name: /^Vidéo d’Élie reçue/ })).toBeInTheDocument()
    expect(button(/^Contre Élie/)).toBeInTheDocument()
  })

  test('s’efface en vidant la case', async () => {
    await seed('Sam')
    await open()
    await userEvent.click(button(/^Contre Sam/))
    await userEvent.clear(screen.getByLabelText('Prénom de l’autre'))
    await userEvent.click(button('Enregistrer'))
    expect(await screen.findByRole('checkbox', { name: /^Vidéo de l’autre reçue/ })).toBeInTheDocument()
    expect((await db.duel.get('pompes'))?.rival).toBeUndefined()
  })
})

describe('corriger un jour passé', () => {
  test('une ligne ouvre le dernier jour à vérifier et dit ce qui manque', async () => {
    const days = heldDays('2027-02-13').filter((d) => d.date !== '2027-02-10')
    days[days.length - 1] = { ...heldDay('2027-02-13'), videoSent: false, videoReceived: false }
    await db.duelDays.bulkAdd(days)
    await seed('Sam')
    await open()
    const line = screen.getByRole('link', { name: /à vérifier/ })
    expect(plain(line)).toContain('2 jours à vérifier Samedi 13 février : ta vidéo et la vidéo de Sam')
    expect(line).toHaveAttribute('href', '#/programme/defi?d=2027-02-13')
  })

  test('toucher un carré passé ouvre ce jour, avec ses flèches et le rappel du contrat', async () => {
    await db.duelDays.bulkAdd(heldDays('2027-02-12'))
    const { container } = await open()
    toucher(container, '2027-02-12')
    expect(await screen.findByRole('heading', { level: 1, name: 'Jour 43' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/defi')
    expect(plain(screen.getByRole('status'))).toBe('43 / 43 pompes')
    expect(screen.getByText(/ne permet pas de rattraper/)).toBeInTheDocument()
    await userEvent.click(button('Jour suivant'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Jour 44' })).toBeInTheDocument()
    await userEvent.click(button('Tout est fait'))
    await waitFor(() => expect(box('Ma vidéo est envoyée')).toBeEnabled())
    await userEvent.click(box('Ma vidéo est envoyée'))
    await waitFor(async () => expect(await db.duelDays.get('2027-02-13')).toEqual({ date: '2027-02-13', sets: [44], videoSent: true }))
    await userEvent.click(button('Jour suivant'))
    expect(await screen.findByRole('heading', { level: 1, name: /^365.pompes$/ })).toBeInTheDocument()
    expect(button('Jour suivant')).toBeDisabled()
  })

  test('les carrés d’aujourd’hui et d’après ne s’ouvrent pas', async () => {
    const { container } = await open()
    expect(container.querySelector('[data-date="2027-02-14"]')).toBeNull()
    expect(container.querySelector('[data-date="2027-02-15"]')).toBeNull()
  })

  test.each(['2027-02-14', '2027-02-15', '2026-12-31', '2027-02-02', 'nimporte', '2027-01-32'])('adresse d’un jour qui n’en est pas un (%s) : la page d’aujourd’hui', async (d) => {
    await seed('Sam', [{ from: '2027-02-02', to: '2027-02-03' }])
    await open(`?d=${d}`)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('365 pompes')
    expect(hero()).toContain('dimanche 14 février')
  })
})

test('l’année : un carré par jour, plein, à vérifier, en pause ou à venir, et aujourd’hui entouré', async () => {
  // Une vidéo reçue le 3 : 43 jours tenus par toi, 44 par Sam.
  await db.duelDays.bulkAdd(heldDays('2027-02-14').filter((d) => d.date !== '2027-02-01').map((d) => (d.date === '2027-02-03' ? { ...d, sets: [] } : d)))
  await seed('Sam', [{ from: '2027-02-01', to: '2027-02-02' }])
  const { container } = await open()
  const year = screen.getByRole('img', { name: /^43 jours tenus/ })
  expect(year.querySelectorAll('i[class]:not(.off)')).toHaveLength(366)
  expect(versus()).toBe('Toi 43 jours Sam 44 jours')
  const february = within(year).getByText('Févr.').parentElement!
  expect([...february.querySelectorAll('i')].slice(0, 15).map((i) => i.className)).toEqual(['paused', 'held', 'missing', ...Array(10).fill('held'), 'held today', 'next'])
  expect(container.querySelector('[data-date="2027-02-01"]')).toBeNull()
  expect(screen.getByText('Touche un jour passé pour le corriger.')).toBeInTheDocument()
})

test('avant le départ : le compte à rebours, le prénom et les règles, rien à noter', async () => {
  vi.setSystemTime(new Date(2026, 11, 27, 18))
  await open()
  expect(hero()).toContain('Départ le vendredi 1er janvier 2027')
  expect(plain(screen.getByRole('status'))).toBe('5 jours avant le départ')
  expect(screen.getByLabelText('Prénom de l’autre')).toBeInTheDocument()
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(screen.queryByRole('button', { name: '+5' })).toBeNull()
  expect(screen.queryByRole('group', { name: 'Jours tenus' })).toBeNull()
  expect(screen.getByRole('link', { name: /^Les règles du contrat/ })).toHaveAttribute('href', '#/programme/defi/regles')
  expect(screen.queryByRole('link', { name: /^Blessé ou malade/ })).toBeNull()
})

test('en pause : le nombre qui attend et le chemin de la reprise, rien à noter', async () => {
  await db.duelDays.bulkAdd(heldDays('2027-02-11'))
  await seed('Sam', [{ from: '2027-02-12' }])
  await open()
  expect(hero()).toContain('En pause depuis le vendredi 12 février')
  expect(plain(screen.getByRole('status'))).toBe('43 pompes à la reprise')
  expect(screen.getByRole('link', { name: 'Reprendre le défi' })).toHaveAttribute('href', '#/programme/defi/pause')
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(versus()).toBe('Toi 42 jours Sam 42 jours')
  expect(plain(screen.getByRole('link', { name: /^Blessé ou malade/ }))).toContain('En pause depuis le 12 février')
})

test('après la fin : le bilan, et les jours restent corrigeables', async () => {
  vi.setSystemTime(new Date(2028, 0, 2, 12))
  await db.duelDays.bulkAdd(heldDays('2027-12-30'))
  await seed('Sam')
  await open()
  expect(hero()).toContain('Défi terminé le vendredi 31 décembre 2027')
  expect(plain(screen.getByRole('status'))).toBe('364 / 365 jours')
  expect(screen.getByRole('link', { name: /^1.jour à vérifier/ })).toHaveAttribute('href', '#/programme/defi?d=2027-12-31')
  const pause = screen.getByRole('link', { name: /^Blessé ou malade.\? Ajouter ou corriger une pause/ })
  expect(pause).toHaveAttribute('href', '#/programme/defi/pause')
})

test('la page suit le jour : ouverte la veille, elle passe au lendemain au retour dans l’appli', async () => {
  await open()
  expect(hero()).toContain('Jour 45')
  vi.setSystemTime(new Date(2027, 1, 15, 7))
  fireEvent(document, new Event('visibilitychange'))
  await waitFor(() => expect(hero()).toContain('Jour 46'))
})
