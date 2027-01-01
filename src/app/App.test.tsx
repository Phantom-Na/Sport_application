import { act, render, screen, waitFor, within } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { navigate } from './router'

beforeEach(() => {
  location.hash = ''
})

test('trois onglets : Journal, Sport, Nutrition', () => {
  render(<App />)
  for (const n of ['Journal', 'Sport', 'Nutrition']) {
    expect(screen.getByRole('link', { name: n })).toBeInTheDocument()
  }
  expect(screen.queryByRole('link', { name: 'Poids' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Repas' })).toBeNull()
})

test("l'onglet Sport ouvre les exercices par muscle, jusqu'à une variante", async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('link', { name: 'Sport' }))
  expect(await screen.findByRole('heading', { name: 'Sport' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Pectoraux/ })).toBeNull()
  await userEvent.click(await screen.findByRole('link', { name: /^Musculation/ }))
  await userEvent.click(await screen.findByRole('link', { name: /^Exercices/ }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Exercices' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: /Pectoraux/ }))
  expect(location.hash).toBe('#/programme/exercices?groupe=pectoraux')
  expect(screen.getByRole('link', { name: 'Sport' })).toHaveAttribute('aria-current', 'page')
  await userEvent.click(await screen.findByRole('link', { name: /^Développé couché/ }))
  await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Variante' }), 'incline-db-press')
  expect(await screen.findByRole('heading', { level: 3, name: 'Développé incliné aux haltères' })).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Variante' })).toHaveValue('incline-db-press')
  expect(screen.getByRole('link', { name: 'Sport' })).toHaveAttribute('aria-current', 'page')
})

test("l'accueil Sport mène à Mon programme, onglet allumé", async () => {
  location.hash = '#/programme'
  render(<App />)
  await userEvent.click(await screen.findByRole('link', { name: /^Musculation/ }))
  await userEvent.click(await screen.findByRole('link', { name: /^Mon programme/ }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Mon programme' })).toBeInTheDocument()
  expect(location.hash).toBe('#/programme/mon-programme')
  expect(screen.getByRole('link', { name: 'Sport' })).toHaveAttribute('aria-current', 'page')
})

test("l'onglet Nutrition affiche les repas enregistrés", async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('link', { name: 'Nutrition' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Nutrition' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Nutrition' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('button', { name: 'Nouveau repas enregistré' })).toBeInTheDocument()
  expect(location.hash).toBe('#/nutrition')
})

test.each(['#/repas', '#/reglages/aliments'])('ancienne adresse %s → Nutrition › Repas', async (hash) => {
  location.hash = hash
  render(<App />)
  expect(await screen.findByRole('heading', { level: 2, name: 'Mes aliments' })).toBeInTheDocument()
  expect(location.hash).toBe('#/nutrition')
  expect(screen.getByRole('link', { name: 'Nutrition' })).toHaveAttribute('aria-current', 'page')
})

test("une ancienne adresse ouverte juste après l'affichage n'est pas avalée", async () => {
  // Le changement d'adresse arrive après l'affichage du Journal, avant ses effets.
  function OpensOldAddress() {
    useLayoutEffect(() => {
      location.hash = '#/reglages/aliments'
    }, [])
    return null
  }
  render(
    <>
      <App />
      <OpensOldAddress />
    </>,
  )
  expect(await screen.findByRole('heading', { level: 2, name: 'Mes aliments' })).toBeInTheDocument()
  await waitFor(() => expect(location.hash).toBe('#/nutrition'))
})

test("depuis Nutrition, l'ancienne adresse #/repas est aussi remplacée dans la barre", async () => {
  location.hash = '#/nutrition'
  render(<App />)
  await screen.findByRole('heading', { level: 2, name: 'Mes aliments' })
  act(() => {
    location.hash = '#/repas'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
  await waitFor(() => expect(location.hash).toBe('#/nutrition'))
  act(() => {
    location.hash = '#/reglages/aliments?x=1'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
  await waitFor(() => expect(location.hash).toBe('#/nutrition?x=1'))
})

test('sous-onglet Compléments : onglet Nutrition allumé, sous-onglet actif, roue qui y ramène', async () => {
  location.hash = '#/nutrition/complements'
  render(<App />)
  const tabs = await screen.findByRole('navigation', { name: 'Sous-onglets Nutrition' })
  expect(within(tabs).getByRole('link', { name: 'Compléments' })).toHaveAttribute('aria-current', 'page')
  expect(within(tabs).getByRole('link', { name: 'Repas' })).not.toHaveAttribute('aria-current')
  expect(within(tabs).getByRole('link', { name: 'Repas' })).toHaveAttribute('href', '#/nutrition')
  expect(screen.getByRole('link', { name: 'Nutrition' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: 'Réglages' })).toHaveAttribute('href', '#/reglages?retour=%2Fnutrition%2Fcomplements')
})

test.each(['#/poids', '#/reglages/repas'])('ancienne adresse %s → le Journal', async (hash) => {
  location.hash = hash
  render(<App />)
  expect(await screen.findByRole('button', { name: '+ Nouveau repas' })).toBeInTheDocument()
})

test("la vue 7 jours garde l'onglet Journal allumé", () => {
  location.hash = '#/aujourdhui/semaine?d=2026-12-03'
  render(<App />)
  expect(screen.getByRole('link', { name: 'Journal' })).toHaveAttribute('aria-current', 'page')
})

test('la route sauvegarde affiche la page Sauvegarde', async () => {
  location.hash = '#/reglages/sauvegarde'
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Sauvegarde' })).toBeInTheDocument()
})

test('la page par défaut est le journal du jour', async () => {
  render(<App />)
  expect(await screen.findByRole('button', { name: '+ Nouveau repas' })).toBeInTheDocument()
})

test('la route semaine affiche les 7 jours finissant au jour donné', async () => {
  location.hash = '#/aujourdhui/semaine?d=2026-12-03'
  render(<App />)
  expect(await screen.findByRole('heading', { name: '7 derniers jours' })).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: /^ven\. 27/ })).toHaveAttribute('href', '#/aujourdhui?d=2026-11-27')
})

describe('bandeau de sauvegarde', () => {
  afterEach(async () => {
    const { db } = await import('../db/db')
    await db.meta.delete('lastBackupAt')
  })

  test('sauvegarde de plus de 7 jours → bandeau discret sur Aujourd’hui avec lien vers Sauvegarde', async () => {
    const { db } = await import('../db/db')
    await db.meta.put({ key: 'lastBackupAt', value: '2020-01-01T00:00:00.000Z' })
    render(<App />)
    const link = await screen.findByRole('link', { name: 'Sauvegarder' })
    expect(link).toHaveAttribute('href', '#/reglages/sauvegarde')
    expect(screen.getByText(/Pense à sauvegarder tes données/)).toBeInTheDocument()
  })

  test('sauvegarde récente → pas de bandeau', async () => {
    const { db } = await import('../db/db')
    await db.meta.put({ key: 'lastBackupAt', value: new Date().toISOString() })
    render(<App />)
    await screen.findByRole('button', { name: '+ Nouveau repas' })
    expect(screen.queryByRole('link', { name: 'Sauvegarder' })).toBeNull()
  })
})

describe('roue des réglages', () => {
  test('la roue ouvre Réglages depuis le Journal, en se souvenant du jour', async () => {
    render(<App />)
    expect(await screen.findByRole('link', { name: 'Réglages' })).toHaveAttribute('href', '#/reglages?retour=%2Faujourdhui')
  })

  test('depuis un jour passé, la roue retient ce jour', async () => {
    location.hash = '#/aujourdhui?d=2026-11-20'
    render(<App />)
    expect(await screen.findByRole('link', { name: 'Réglages' })).toHaveAttribute('href', '#/reglages?retour=%2Faujourdhui%3Fd%3D2026-11-20')
  })

  test.each([
    ['#/programme', '#/reglages?retour=%2Fprogramme'],
    ['#/programme/exercices?groupe=pectoraux', '#/reglages?retour=%2Fprogramme%2Fexercices%3Fgroupe%3Dpectoraux'],
    ['#/nutrition', '#/reglages?retour=%2Fnutrition'],
  ])('la roue existe aussi sur %s', async (hash, href) => {
    location.hash = hash
    render(<App />)
    expect(await screen.findByRole('link', { name: 'Réglages' })).toHaveAttribute('href', href)
  })

  test('pastille sur la roue quand la sauvegarde est en retard', async () => {
    const { db } = await import('../db/db')
    await db.meta.put({ key: 'lastBackupAt', value: '2020-01-01T00:00:00.000Z' })
    render(<App />)
    const gear = await screen.findByRole('link', { name: 'Réglages' })
    await vi.waitFor(() => expect(gear.querySelector('.badge')).not.toBeNull())
    await db.meta.delete('lastBackupAt')
  })
})

test('#/reglages/profil/poids affiche la page Poids', async () => {
  location.hash = '#/reglages/profil/poids'
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Poids' })).toBeInTheDocument()
})

test("Réglages se souvient de l'écran d'origine même après une de ses pages", async () => {
  location.hash = '#/aujourdhui?d=2026-11-20'
  render(<App />)
  await userEvent.click(await screen.findByRole('link', { name: 'Réglages' }))
  await userEvent.click(await screen.findByRole('link', { name: 'Profil et cibles' }))
  await userEvent.click(await screen.findByRole('link', { name: '‹ Retour' }))
  await screen.findByRole('heading', { name: 'Réglages' })
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/aujourdhui?d=2026-11-20')
})

describe('retour du défi', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date(2027, 0, 10, 10), toFake: ['Date'] }))
  afterEach(() => vi.useRealTimers())
  const back = () => screen.findByRole('link', { name: '‹ Retour' })

  test("ouvert depuis l'accueil, il y ramène, au jour qu'on regardait, même après une de ses pages", async () => {
    location.hash = '#/aujourdhui?d=2027-01-08'
    render(<App />)
    await userEvent.click(await screen.findByRole('link', { name: /^Défi de l’année/ }))
    await screen.findByRole('heading', { level: 1, name: /^365/ })
    expect(await back()).toHaveAttribute('href', '#/aujourdhui?d=2027-01-08')
    await userEvent.click(screen.getByRole('link', { name: /^Les règles/ }))
    await screen.findByRole('heading', { level: 1, name: /règles/i })
    await userEvent.click(await back())
    await screen.findByRole('heading', { level: 1, name: /^365/ })
    expect(await back()).toHaveAttribute('href', '#/aujourdhui?d=2027-01-08')
  })

  test('passer par Sport ne change pas ce retour', async () => {
    location.hash = '#/aujourdhui?d=2027-01-08'
    render(<App />)
    await screen.findByRole('link', { name: /^Défi de l’année/ })
    await userEvent.click(screen.getByRole('link', { name: 'Sport' }))
    await screen.findByRole('heading', { level: 1, name: 'Sport' })
    act(() => navigate('/programme/defi'))
    await screen.findByRole('heading', { level: 1, name: /^365/ })
    expect(await back()).toHaveAttribute('href', '#/aujourdhui?d=2027-01-08')
  })

  test.each(['regles', 'pause', 'reglages'])('le mois choisi au calendrier reste au retour (%s)', async (page) => {
    vi.setSystemTime(new Date(2027, 1, 14, 10))
    location.hash = '#/programme/defi?m=2027-01'
    render(<App />)
    await screen.findByRole('region', { name: 'Janvier' })
    await userEvent.click(screen.getByRole('link', { name: page === 'regles' ? /^Les règles/ : page === 'pause' ? /^Blessé ou malade/ : 'Réglages' }))
    await screen.findByRole('heading', { level: 1, name: page === 'regles' ? /règles/i : page === 'pause' ? /pause|malade/i : 'Réglages' })
    await userEvent.click(await back())
    expect(await screen.findByRole('region', { name: 'Janvier' })).toBeInTheDocument()
  })

  test.each(['', '/regles', '/pause'])('dans le défi (%s), l’onglet allumé est le Journal, d’où il s’ouvre', async (page) => {
    location.hash = `#/programme/defi${page}`
    render(<App />)
    await back()
    const lit = within(screen.getByRole('navigation')).getAllByRole('link').filter((a) => a.hasAttribute('aria-current'))
    expect(lit.map((a) => a.textContent)).toEqual(['Journal'])
  })
})
