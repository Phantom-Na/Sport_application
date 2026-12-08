import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ROUTES } from '../app/router'
import { ProgrammePage } from './ProgrammePage'

const at = (query: string, path: string = ROUTES.exercises) => render(<ProgrammePage path={path} params={new URLSearchParams(query)} />)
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

describe('accueil de Programme', () => {
  test('deux cartes, aucune bibliothèque ouverte d’office', () => {
    at('', ROUTES.programme)
    expect(screen.getByRole('heading', { level: 1, name: 'Programme' })).toBeInTheDocument()
    const mine = screen.getByRole('link', { name: /Mon programme/ })
    expect(mine).toHaveAttribute('href', '#/programme/mon-programme')
    expect(mine).toHaveTextContent('Tes séances et ton échelon')
    expect(mine).toHaveTextContent('Bientôt')
    const library = screen.getByRole('link', { name: /Exercices/ })
    expect(library).toHaveAttribute('href', '#/programme/exercices')
    expect(library).toHaveTextContent('708 exercices · 16 groupes musculaires')
    expect(screen.queryByRole('link', { name: /Pectoraux/ })).toBeNull()
    expect(screen.queryByRole('link', { name: '‹ Retour' })).toBeNull()
  })

  test('chemin inconnu sous Programme : l’accueil', () => {
    at('', '/programme/xyz')
    expect(screen.getByRole('heading', { level: 1, name: 'Programme' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Exercices/ })).toBeInTheDocument()
  })

  test('Mon programme : page d’attente, avec retour vers l’accueil', () => {
    at('', ROUTES.myProgramme)
    expect(screen.getByRole('heading', { level: 1, name: 'Mon programme' })).toBeInTheDocument()
    expect(screen.getByText(/arrive bientôt/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme')
  })

  test('bibliothèque : titre Exercices, retour vers l’accueil de Programme', () => {
    at('')
    expect(screen.getByRole('heading', { level: 1, name: 'Exercices' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme')
  })

  test('groupe : retour vers la bibliothèque', () => {
    at('groupe=pectoraux')
    expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/exercices')
  })

  test('ancien lien #/programme?groupe=…&exo=… : la fiche, avec les nouvelles adresses', () => {
    at('groupe=pectoraux&exo=dips', ROUTES.programme)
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

test('étapes numérotées, puis les conseils dans une liste à part', () => {
  at('groupe=pectoraux&exo=bench-press')
  expect(within(screen.getByRole('list', { name: 'Étapes' })).getAllByRole('listitem')).toHaveLength(5)
  expect(within(screen.getByRole('list', { name: 'Conseils' })).getAllByRole('listitem')).toHaveLength(3)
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
  rerender(<ProgrammePage path={ROUTES.exercises} params={new URLSearchParams('groupe=pectoraux&exo=bench-press&v=bench-press')} />)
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
  const go = (rerender: (ui: React.ReactElement) => void, query: string, path: string = ROUTES.exercises) =>
    rerender(<ProgrammePage path={path} params={new URLSearchParams(query)} />)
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

  test('revenir à l’accueil depuis la liste des groupes défilée l’affiche en haut', () => {
    const { rerender } = at('')
    setScrollY(900)
    scrollTo.mockClear()
    go(rerender, '', ROUTES.programme)
    expect(screen.getByRole('link', { name: /Mon programme/ })).toBeInTheDocument()
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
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
