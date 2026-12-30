import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { ProgrammePage } from './ProgrammePage'

const at = (query: string) => render(<ProgrammePage params={new URLSearchParams(query)} />)
/** Rôle de chaque zone d'un muscle sur la silhouette ; échoue si le muscle n'y est pas. */
function roles(container: HTMLElement, zone: string): (string | null)[] {
  const zones = [...container.querySelectorAll(`[data-muscle-id="${zone}"]`)]
  if (zones.length === 0) throw new Error(`zone absente de la silhouette : ${zone}`)
  return zones.map((g) => g.getAttribute('data-role'))
}
const section = (title: string) => {
  const s = screen.getByRole('heading', { name: title }).closest('section')
  if (!s) throw new Error(`section absente : ${title}`)
  return within(s)
}

describe('bibliothèque', () => {
  test('?exercice=<id> ouvre la fiche de cet exercice, retour vers son groupe', () => {
    at('exercice=bench-press')
    expect(screen.getByRole('heading', { level: 1, name: 'Développé couché' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Développé couché à la barre' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/exercices?groupe=pectoraux')
  })

  test('?exercice=<id>&retour=/programme/seance : retour vers la séance', () => {
    at('exercice=bench-press&retour=%2Fprogramme%2Fseance')
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/seance')
  })

  test('retour hors de Sport ignoré, exercice inconnu : la liste des groupes', () => {
    at('exercice=bench-press&retour=https%3A%2F%2Fexemple.com')
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/exercices?groupe=pectoraux')
    at('exercice=inconnu')
    expect(screen.getAllByRole('heading', { level: 1, name: 'Exercices' }).length).toBeGreaterThan(0)
  })

  test('bibliothèque : titre Exercices, retour vers Musculation', () => {
    at('')
    expect(screen.getByRole('heading', { level: 1, name: 'Exercices' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/musculation')
  })

  test('groupe : retour vers la bibliothèque', () => {
    at('groupe=pectoraux')
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/exercices')
  })

  test('ancien lien #/programme?groupe=…&exo=… : la fiche, avec les nouvelles adresses', () => {
    at('groupe=pectoraux&exo=dips')
    expect(screen.getByRole('heading', { level: 1, name: 'Dips' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dips pectoraux' })).toHaveAttribute('href', '#/programme/exercices?groupe=pectoraux&exo=dips&v=dips')
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/exercices?groupe=pectoraux')
  })
})

test('bibliothèque : les 17 groupes, tous ouverts, avec leur nombre d’exercices', () => {
  at('')
  expect(screen.getByRole('heading', { name: 'Exercices' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Pectoraux/ })).toHaveAttribute('href', '#/programme/exercices?groupe=pectoraux')
  expect(screen.getByRole('link', { name: /Pectoraux/ })).toHaveTextContent('81 exercices')
  expect(screen.getByRole('link', { name: /Fessiers/ })).toHaveTextContent('193 exercices')
  expect(screen.getByRole('link', { name: /Relaxation/ })).toHaveTextContent('1 exercice')
  expect(document.querySelectorAll('.group-grid a')).toHaveLength(17)
  expect(screen.queryByText(/bientôt/)).toBeNull()
  expect(document.querySelector('[aria-disabled]')).toBeNull()
})

test('bibliothèque : mention RepDB visible, avec son lien', () => {
  at('')
  expect(screen.getByRole('link', { name: 'Exercise data by RepDB (repdb.co)' })).toHaveAttribute('href', 'https://repdb.co')
})

test('groupe Pectoraux : une famille avec son nombre de variantes, un exercice seul avec sa catégorie', () => {
  at('groupe=pectoraux')
  expect(screen.getByRole('heading', { name: 'Pectoraux' })).toBeInTheDocument()
  const bench = screen.getByRole('link', { name: /^Développé couché/ })
  expect(bench).toHaveAttribute('href', '#/programme/exercices?groupe=pectoraux&exo=bench-press')
  expect(bench).toHaveTextContent('24 variantes')
  expect(screen.getByRole('link', { name: /Étirement des pectoraux à l'élastique/ })).toHaveTextContent('Étirement')
  expect(screen.getByRole('link', { name: 'Exercise data by RepDB (repdb.co)' })).toBeInTheDocument()
})

test('famille sans variante choisie : la principale, avec ses deux images ; plus de 12 variantes : un menu déroulant', () => {
  at('groupe=pectoraux&exo=bench-press')
  expect(screen.getByRole('heading', { level: 1, name: 'Développé couché' })).toBeInTheDocument()
  const menu = screen.getByRole('combobox', { name: 'Variante' })
  expect(within(menu).getAllByRole('option')).toHaveLength(24)
  expect(menu).toHaveValue('bench-press')
  expect(within(menu).getByRole('option', { name: 'Développé couché à la barre' })).toHaveProperty('selected', true)
  expect(screen.queryByRole('list', { name: 'Variantes' })).toBeNull()
  expect(screen.getByRole('img', { name: 'Développé couché à la barre : position de départ' })).toHaveAttribute('src', `${import.meta.env.BASE_URL}exos/bench-press-start.webp`)
  expect(document.querySelector('img.demo-end')).toHaveAttribute('src', `${import.meta.env.BASE_URL}exos/bench-press-peak.webp`)
  expect(screen.getByText('Départ ⇄ effort')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Exercise data by RepDB (repdb.co)' })).toBeInTheDocument()
})

test('choisir une variante dans le menu ouvre sa fiche', async () => {
  at('groupe=pectoraux&exo=bench-press')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Variante' }), 'smith-machine-decline-bench-press')
  expect(window.location.hash).toBe('#/programme/exercices?groupe=pectoraux&exo=bench-press&v=smith-machine-decline-bench-press')
})

test('famille de 12 variantes ou moins : une rangée de boutons, la variante affichée marquée', () => {
  at('groupe=pectoraux&exo=dips')
  const chips = within(screen.getByRole('list', { name: 'Variantes' }))
  expect(chips.getAllByRole('link')).toHaveLength(6)
  expect(chips.getByRole('link', { name: 'Dips pectoraux' })).toHaveAttribute('aria-current', 'true')
  expect(chips.getAllByRole('link')[1]).toHaveAttribute('href', expect.stringMatching(/^#\/programme\/exercices\?groupe=pectoraux&exo=dips&v=/))
  expect(screen.queryByRole('combobox')).toBeNull()
})

test('le nom de la variante est rappelé au-dessus des étapes', () => {
  at('groupe=pectoraux&exo=bench-press&v=incline-db-press')
  expect(section('Exécution').getByRole('heading', { level: 3, name: 'Développé incliné aux haltères' })).toBeInTheDocument()
})

test('étapes numérotées, puis la fiche de conseils du mouvement dans sa propre carte', () => {
  at('groupe=quadriceps&exo=squat&v=squat')
  expect(within(screen.getByRole('list', { name: 'Étapes' })).getAllByRole('listitem')).toHaveLength(5)
  expect(section('Exécution').queryByRole('list', { name: 'Conseils' })).toBeNull()
  const card = section('Conseils')
  const cues = within(card.getByRole('list', { name: 'Conseils' })).getAllByRole('listitem')
  expect(cues).toHaveLength(4)
  expect(cues[1]).toHaveTextContent("Garde le poids sur tout le pied, et les genoux dans l'axe des orteils.")
  expect(card.getByRole('heading', { level: 3, name: 'Erreurs à éviter' })).toBeInTheDocument()
  const mistakes = within(card.getByRole('list', { name: 'Erreurs à éviter' })).getAllByRole('listitem')
  expect(mistakes).toHaveLength(3)
  expect(mistakes[0]).toHaveTextContent("Genoux qui rentrent vers l'intérieur : Écarte-les, et allège s'ils rentrent encore.")
  expect(cues[0].querySelector('.advice-ok')).not.toBeNull()
  expect(mistakes[0].querySelector('.advice-no')).not.toBeNull()
  expect(card.getByText('Sécurité').closest('p')).toHaveTextContent(/barres ou butées de sécurité/)
  expect(card.getByText('La recherche').closest('p')).toHaveTextContent(/Ils peuvent dépasser un peu les orteils.*Étude sur le squat, 2003/)
  expect(card.queryByText('Astuce')).toBeNull()
})

test('la fiche suit la variante : incliné, haltères…', () => {
  at('groupe=pectoraux&exo=bench-press&v=incline-db-press')
  expect(section('Conseils').getByText(/^Incline le banc d'environ 30°/)).toBeInTheDocument()
})

test('astuce affichée quand il y en a une ; pas de titre « Erreurs à éviter » vide', () => {
  at('exercice=seated-calf-raise')
  expect(section('Conseils').getByText('Astuce').closest('p')).toHaveTextContent(/À lui seul/)
  expect(screen.queryByRole('heading', { name: 'Erreurs à éviter' })).toBeNull()
})

test('exercice sans fiche (étirement) : ses conseils restent sous les étapes', () => {
  at('groupe=pectoraux&exo=banded-chest-stretch')
  expect(section('Exécution').getByRole('list', { name: 'Conseils' })).toBeInTheDocument()
  expect(screen.getAllByRole('heading', { name: 'Conseils' })).toHaveLength(1)
  expect(screen.queryByRole('heading', { name: 'Erreurs à éviter' })).toBeNull()
})

test('prise serrée, depuis les triceps : triceps en principal, pectoraux en secondaire, biceps non surligné', () => {
  const { container } = at('groupe=triceps&exo=bench-press&v=close-grip-bench-press')
  expect(roles(container, 'triceps_brachii').every((r) => r === 'primary')).toBe(true)
  expect(roles(container, 'pectoralis_major').every((r) => r === 'secondary')).toBe(true)
  expect(roles(container, 'biceps_brachii').every((r) => r === null)).toBe(true)
})

test('les quadriceps colorent leurs trois zones de la silhouette', () => {
  const { container } = at('groupe=quadriceps&exo=squat&v=squat')
  for (const zone of ['rectus_femoris', 'vastus_lateralis', 'vastus_medialis']) expect(roles(container, zone).every((r) => r === 'primary'), zone).toBe(true)
})

test('légende accordée : « Principaux » à plusieurs, « Secondaire » seul', () => {
  at('groupe=pectoraux&exo=dips&v=dips')
  expect(screen.getByText('Principaux : Pectoraux, Triceps')).toBeInTheDocument()
  expect(screen.getByText('Secondaire : Épaules (avant)')).toBeInTheDocument()
})

test('légende : muscle principal et muscles secondaires nommés en français', () => {
  at('groupe=pectoraux&exo=bench-press')
  expect(screen.getByText('Principal : Pectoraux')).toBeInTheDocument()
  expect(screen.getByText('Secondaires : Épaules (avant), Triceps')).toBeInTheDocument()
})

test('changer de variante efface les anciens surlignages', () => {
  const { container, rerender } = at('groupe=pectoraux&exo=bench-press&v=single-arm-dumbbell-bench-press')
  expect(roles(container, 'serratus_anterior').every((r) => r === 'secondary')).toBe(true)
  rerender(<ProgrammePage params={new URLSearchParams('groupe=pectoraux&exo=bench-press&v=bench-press')} />)
  expect(roles(container, 'serratus_anterior').every((r) => r === null)).toBe(true)
})

test('la silhouette arrive sans ses styles ni ses infobulles anglaises', () => {
  const { container } = at('groupe=pectoraux&exo=bench-press')
  expect(container.querySelector('.muscle-map svg')).not.toBeNull()
  expect(container.querySelector('.muscle-map style')).toBeNull()
  expect(container.querySelector('.muscle-map title')).toBeNull()
})

test('exercice seul de sa famille, à une seule illustration : pas de variantes, pas d’animation', () => {
  at('groupe=pectoraux&exo=banded-chest-stretch')
  expect(screen.getByRole('heading', { level: 1, name: "Étirement des pectoraux à l'élastique" })).toBeInTheDocument()
  expect(screen.queryByRole('list', { name: 'Variantes' })).toBeNull()
  expect(screen.getByRole('img', { name: "Étirement des pectoraux à l'élastique : illustration" })).toHaveAttribute('src', `${import.meta.env.BASE_URL}exos/banded-chest-stretch-main.webp`)
  expect(document.querySelector('img.demo-end')).toBeNull()
  expect(screen.queryByText('Départ ⇄ effort')).toBeNull()
})

test('relaxation : la posture du cadavre, sans silhouette de muscles', () => {
  at('groupe=relaxation&exo=savasana')
  expect(screen.getByRole('heading', { level: 1, name: 'Posture du cadavre (relaxation)' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Muscles cibles' })).toBeNull()
  expect(within(screen.getByRole('list', { name: 'Étapes' })).getAllByRole('listitem')).toHaveLength(5)
})

test('variante inconnue, ou d’un autre groupe : la principale de la famille', () => {
  const { unmount } = at('groupe=pectoraux&exo=bench-press&v=inconnue')
  expect(screen.getByRole('combobox', { name: 'Variante' })).toHaveValue('bench-press')
  unmount()
  at('groupe=pectoraux&exo=bench-press&v=close-grip-bench-press')
  expect(screen.getByRole('combobox', { name: 'Variante' })).toHaveValue('bench-press')
})

test('groupe ou famille inconnus : la liste qui va avec', () => {
  at('groupe=inconnu&exo=bench-press')
  expect(screen.getByRole('heading', { name: 'Exercices' })).toBeInTheDocument()
  at('groupe=pectoraux&exo=inconnu')
  expect(screen.getByRole('heading', { name: 'Pectoraux' })).toBeInTheDocument()
})

describe('position dans la page', () => {
  const setScrollY = (y: number) => Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
  const go = (rerender: (ui: React.ReactElement) => void, query: string) => rerender(<ProgrammePage params={new URLSearchParams(query)} />)
  let scrollTo: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    setScrollY(0)
  })
  afterEach(() => {
    scrollTo.mockRestore()
    setScrollY(0)
  })

  test('ouvrir un exercice en bas d’une longue liste montre le haut de sa page', () => {
    const { rerender } = at('groupe=fessiers')
    setScrollY(3000)
    scrollTo.mockClear()
    go(rerender, 'groupe=fessiers&exo=turkish-get-up')
    expect(screen.getByRole('heading', { level: 1, name: /get-up/i })).toBeInTheDocument()
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
  })

  test('changer de variante garde la position (on reste sur les puces)', () => {
    const { rerender } = at('groupe=pectoraux&exo=bench-press')
    scrollTo.mockClear()
    go(rerender, 'groupe=pectoraux&exo=bench-press&v=incline-db-press')
    expect(scrollTo).not.toHaveBeenCalled()
  })

  test('« Retour » ramène la liste là où on l’avait laissée', () => {
    const { rerender } = at('groupe=fessiers')
    setScrollY(1500)
    window.dispatchEvent(new Event('scroll'))
    go(rerender, 'groupe=fessiers&exo=turkish-get-up')
    setScrollY(0)
    scrollTo.mockClear()
    go(rerender, 'groupe=fessiers')
    expect(scrollTo).toHaveBeenLastCalledWith(0, 1500)
  })

  test('un autre groupe s’ouvre en haut', () => {
    const { rerender } = at('groupe=fessiers')
    setScrollY(1500)
    window.dispatchEvent(new Event('scroll'))
    scrollTo.mockClear()
    go(rerender, 'groupe=abdos')
    expect(screen.getByRole('heading', { level: 1, name: 'Abdominaux' })).toBeInTheDocument()
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
  })
})

describe('exercices perso', () => {
  beforeEach(async () => {
    await resetDb()
  })

  test('l’accueil montre Mes exercices avant Par muscle', async () => {
    await db.customExercises.bulkAdd([
      { id: 'perso:r', name: 'Rameur', mode: 'duree' },
      { id: 'perso:p', name: 'Presse', group: 'quadriceps', mode: 'poids' },
    ])
    at('')
    const presse = await screen.findByRole('link', { name: /^Presse/ })
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(titles.indexOf('Mes exercices')).toBeGreaterThanOrEqual(0)
    expect(titles.indexOf('Mes exercices')).toBeLessThan(titles.indexOf('Par muscle'))
    const rows = [...document.querySelectorAll('.custom-list a')]
    expect(rows.map((a) => a.textContent)).toEqual(['Presse Quadriceps', 'Rameur Durée'])
    expect(presse).toHaveAttribute('href', `#/programme/exercices/perso?${new URLSearchParams({ id: 'perso:p', retour: '/programme/exercices' })}`)
    expect(screen.getByRole('link', { name: 'Créer un exercice' })).toHaveAttribute('href', `#/programme/exercices/perso?${new URLSearchParams({ retour: '/programme/exercices' })}`)
    expect(screen.queryByText(/Il te manque un exercice/)).toBeNull()
  })

  test('sans exercice perso : la phrase d’invitation et le bouton', async () => {
    at('')
    expect(await screen.findByText('Il te manque un exercice ou une machine ? Crée-le : tu le retrouveras dans « Choisir un exercice ».')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Créer un exercice' })).toBeInTheDocument()
  })

  test('dans un groupe, les exercices perso viennent en tête avec « À toi »', async () => {
    await db.customExercises.add({ id: 'perso:p', name: 'Presse', group: 'quadriceps', mode: 'poids' })
    const { unmount } = at('')
    const tile = screen.getByRole('link', { name: /^Quadriceps/ })
    const before = Number(tile.textContent?.match(/(\d+) exercice/)?.[1])
    await waitFor(() => expect(tile).toHaveTextContent(`${before + 1} exercices`))
    unmount()
    at('groupe=quadriceps')
    const first = (await screen.findByRole('link', { name: 'Presse À toi' }))
    expect(document.querySelector('.settings-list a')).toBe(first)
    expect(first).toHaveAttribute('href', `#/programme/exercices/perso?${new URLSearchParams({ id: 'perso:p', retour: '/programme/exercices?groupe=quadriceps' })}`)
  })
})
