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
/** Un nom entier, où une espace insécable vaut une espace. */
const named = (name: string) => new RegExp(`^${name.replaceAll(' ', '\\s')}$`)
const box = (name: string) => screen.getByRole('checkbox', { name: named(name) })
const hero = () => plain(screen.getByRole('region', { name: 'Le jour' }))
const videos = () => plain(screen.getByRole('region', { name: 'Les vidéos' }))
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
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/aujourdhui')
    expect(hero()).toContain('Jour 45 sur 365 dimanche 14 février')
    expect(plain(screen.getByRole('status'))).toBe('20 / 45 pompes')
    expect(versus()).toBe('Moi 44 jours Sam 45 jours')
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
    expect(versus()).toBe('Moi 0 jour Sam 0 jour')
    expect(videos()).toBe('Les vidéos avant 23 h 59 Moi À envoyer Sam Pas encore reçue')
    await userEvent.click(box('Moi : vidéo envoyée'))
    await waitFor(() => expect(videos()).toContain('Moi Envoyée Sam Pas encore reçue'))
    expect(box('Moi : vidéo envoyée').closest('label')).toHaveClass('done')
    expect(box('Sam : vidéo reçue').closest('label')).not.toHaveClass('done')
    await userEvent.click(box('Sam : vidéo reçue'))
    await waitFor(() => expect(videos()).toContain('Moi Envoyée Sam Reçue'))
    expect(versus()).toBe('Moi 1 jour Sam 1 jour')
    expect(box('Moi : vidéo envoyée')).toBeChecked()
    await userEvent.click(box('Sam : vidéo reçue'))
    await waitFor(() => expect(versus()).toBe('Moi 1 jour Sam 0 jour'))
  })

  test('« Moi » attend toutes les pompes, mais se décoche toujours', async () => {
    await db.duelDays.add({ date: '2027-02-14', sets: [20] })
    await seed('Sam')
    await open()
    const mine = box('Moi : vidéo envoyée')
    expect(mine).toBeDisabled()
    expect(mine).toHaveAccessibleDescription('Après mes pompes')
    expect(box('Sam : vidéo reçue')).toBeEnabled()
    await userEvent.click(button('Tout est fait'))
    await waitFor(() => expect(mine).toBeEnabled())
    expect(mine).toHaveAccessibleDescription('À envoyer')
    await userEvent.click(mine)
    await waitFor(() => expect(mine).toBeChecked())
    await userEvent.click(button('Annuler la dernière série'))
    await waitFor(() => expect(plain(screen.getByRole('status'))).toBe('20 / 45 pompes'))
    await userEvent.click(mine)
    await waitFor(() => expect(mine).not.toBeChecked())
    expect(mine).toBeDisabled()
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
    expect(box('L’autre : vidéo reçue')).toBeInTheDocument()
    expect(versus()).toContain('L’autre')
    expect(button('Enregistrer')).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Prénom de l’autre'), ' Sam ')
    await userEvent.click(button('Enregistrer'))
    expect(await screen.findByRole('checkbox', { name: named('Sam : vidéo reçue') })).toBeInTheDocument()
    expect(screen.queryByLabelText('Prénom de l’autre')).toBeNull()
  })

  test('se corrige en bas de page', async () => {
    await seed('Sam')
    await open()
    await userEvent.click(button(/^Contre Sam/))
    const field = screen.getByLabelText('Prénom de l’autre')
    expect(field).toHaveValue('Sam')
    await userEvent.clear(field)
    await userEvent.type(field, 'Élie')
    await userEvent.click(button('Enregistrer'))
    expect(await screen.findByRole('checkbox', { name: named('Élie : vidéo reçue') })).toBeInTheDocument()
    expect(button(/^Contre Élie/)).toBeInTheDocument()
  })

  test('s’efface en vidant la case', async () => {
    await seed('Sam')
    await open()
    await userEvent.click(button(/^Contre Sam/))
    await userEvent.clear(screen.getByLabelText('Prénom de l’autre'))
    await userEvent.click(button('Enregistrer'))
    expect(await screen.findByRole('checkbox', { name: named('L’autre : vidéo reçue') })).toBeInTheDocument()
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
    expect(plain(line)).toContain('2 jours à vérifier Samedi 13 février : ma vidéo et la vidéo de Sam')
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
    expect(videos()).toBe('Les vidéos Moi Envoyée L’autre Reçue')
    await userEvent.click(button('Jour suivant'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Jour 44' })).toBeInTheDocument()
    expect(videos()).toBe('Les vidéos Moi Après mes pompes L’autre Pas reçue')
    await userEvent.click(button('Tout est fait'))
    await waitFor(() => expect(videos()).toBe('Les vidéos Moi Pas envoyée L’autre Pas reçue'))
    await userEvent.click(box('Moi : vidéo envoyée'))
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

describe('le mois et l’année', () => {
  const month = (name: string) => screen.getByRole('region', { name })
  /** Chaque jour du mois : « numéro état », et `*` s'il s'ouvre. */
  const cells = (name: string) => [...month(name).querySelectorAll('.month > :not(.off)')].map((c) => `${c.querySelector('b')!.textContent} ${c.className}${c.matches('a') ? '*' : ''}`)
  const key = (name: string) => within(month(name)).getAllByRole('listitem').map(plain)
  // Pause le 1er février, rien de noté le 3, la vidéo de Sam pas encore là le 5 ni aujourd'hui.
  const seedFebruary = async () => {
    const noted = heldDays('2027-02-14').filter((d) => d.date !== '2027-02-01')
    await db.duelDays.bulkAdd(noted.map((d) => (d.date === '2027-02-03' ? { ...d, sets: [] } : ['2027-02-05', '2027-02-14'].includes(d.date) ? { ...d, videoReceived: false } : d)))
    await seed('Sam', [{ from: '2027-02-01', to: '2027-02-02' }])
  }

  test('le mois d’aujourd’hui : les deux vidéos, celle de Sam attendue, ma journée incomplète, pause, à venir', async () => {
    await seedFebruary()
    await open()
    const both = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `${from + i} both*`)
    expect(cells('Février').slice(0, 15)).toEqual(['1 paused', '2 both*', '3 missing*', '4 both*', '5 sent*', ...both(6, 13), '14 sent', '15 next'])
    expect(cells('Février')).toHaveLength(28)
    expect(month('Février').querySelector('[aria-current="date"]')).toHaveTextContent(/^14/)
    expect(key('Février')).toEqual(['Les deux vidéos sont là', 'La mienne est envoyée, j’attends Sam', 'Il manque mes pompes ou ma vidéo', 'Pause'])
  })

  test('chaque jour passé dit sa couleur et s’ouvre', async () => {
    await seedFebruary()
    await open()
    const day = (name: string) => within(month('Février')).getByRole('link', { name: named(name) })
    expect(day('2 les deux vidéos sont là')).toHaveAttribute('href', '#/programme/defi?d=2027-02-02')
    expect(day('5 la mienne est envoyée, j’attends Sam')).toBeInTheDocument()
    expect(plain(month('Février'))).toContain('1 pause')
    await userEvent.click(day('3 il manque mes pompes ou ma vidéo'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Jour 33' })).toBeInTheDocument()
  })

  test('les flèches vont de janvier au mois d’aujourd’hui ; sans pause ni prénom, la légende le dit', async () => {
    await db.duelDays.bulkAdd(heldDays('2027-02-13'))
    await open()
    expect(button('Mois suivant')).toBeDisabled()
    await userEvent.click(button('Mois précédent'))
    expect(cells('Janvier')).toHaveLength(31)
    expect(month('Janvier').querySelectorAll('.off')).toHaveLength(4)
    expect(within(month('Janvier')).getByRole('link', { name: named('31 les deux vidéos sont là') })).toBeInTheDocument()
    expect(button('Mois précédent')).toBeDisabled()
    expect(key('Janvier')).toEqual(['Les deux vidéos sont là', 'La mienne est envoyée, j’attends l’autre', 'Il manque mes pompes ou ma vidéo'])
    await userEvent.click(button('Mois suivant'))
    expect(month('Février')).toBeInTheDocument()
  })

  test('page restée ouverte : le calendrier passe au mois suivant avec le jour', async () => {
    vi.setSystemTime(new Date(2027, 1, 28, 23))
    await open()
    expect(month('Février')).toBeInTheDocument()
    vi.setSystemTime(new Date(2027, 2, 1, 7))
    fireEvent(document, new Event('visibilitychange'))
    await waitFor(() => expect(month('Mars')).toBeInTheDocument())
    expect(button('Mois suivant')).toBeDisabled()
  })

  test('un mois choisi reste affiché quand la date change, et l’horloge peut reculer', async () => {
    const turn = (date: Date) => {
      vi.setSystemTime(date)
      fireEvent(document, new Event('visibilitychange'))
    }
    vi.setSystemTime(new Date(2027, 2, 31, 23))
    await open()
    await userEvent.click(button('Mois précédent'))
    turn(new Date(2027, 3, 1, 7))
    await waitFor(() => expect(hero()).toContain('1er avril'))
    expect(month('Février')).toBeInTheDocument()
    turn(new Date(2027, 0, 10, 7))
    await waitFor(() => expect(month('Janvier')).toBeInTheDocument())
    expect(button('Mois suivant')).toBeDisabled()
  })

  test('au retour d’un jour d’un autre mois, le calendrier montre ce mois-là', async () => {
    await db.duelDays.bulkAdd(heldDays('2027-02-13'))
    await open('?d=2027-01-20')
    await userEvent.click(screen.getByRole('link', { name: '‹ Retour' }))
    expect(await screen.findByRole('region', { name: 'Janvier' })).toBeInTheDocument()
    expect(hero()).toContain('dimanche 14 février')
    await userEvent.click(button('Mois suivant'))
    expect(month('Février')).toBeInTheDocument()
  })

  test.each(['2027-03', '2026-12', 'nimporte', ''])('un mois qui n’est pas encore là ou n’existe pas (%s) : celui d’aujourd’hui', async (m) => {
    await open(`?m=${m}`)
    expect(month('Février')).toBeInTheDocument()
    expect(button('Mois suivant')).toBeDisabled()
  })

  test('après une fin repoussée en 2028 : le dernier mois du défi, arrêté à son dernier jour', async () => {
    vi.setSystemTime(new Date(2028, 2, 1, 9))
    await seed('Sam', [{ from: '2027-02-14', to: '2027-02-20' }])
    await open()
    expect(cells('Janvier 2028')).toEqual(['1 missing*', '2 missing*', '3 missing*', '4 missing*', '5 missing*', '6 missing*'])
    expect(button('Mois suivant')).toBeDisabled()
  })

  test('l’année : les mêmes états, un carré par jour ; seuls les jours passés hors pause se touchent', async () => {
    await seedFebruary()
    const { container } = await open()
    const year = screen.getByRole('img', { name: /^43 jours tenus/ })
    expect(year.querySelectorAll('i[class]:not(.off)')).toHaveLength(366)
    expect(versus()).toBe('Moi 43 jours Sam 42 jours')
    const february = within(year).getByText('Févr.').parentElement!
    expect([...february.querySelectorAll('i')].slice(0, 15).map((i) => i.className)).toEqual(['paused', 'both', 'missing', 'both', 'sent', ...Array(8).fill('both'), 'sent', 'next'])
    expect(container.querySelector('[data-date="2027-02-01"]')).toBeNull()
    expect(screen.getByText('Mêmes couleurs que le mois. Touche un jour passé pour le corriger.')).toBeInTheDocument()
  })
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
  expect(screen.queryByRole('button', { name: 'Mois précédent' })).toBeNull()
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
  expect(versus()).toBe('Moi 42 jours Sam 42 jours')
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
