import { render, screen, within } from '@testing-library/react'
import { ProgrammePage } from './ProgrammePage'

const at = (query: string) => render(<ProgrammePage params={new URLSearchParams(query)} />)
/** Rôle de chaque zone d'un muscle sur la silhouette ; échoue si le muscle n'y est pas. */
function roles(container: HTMLElement, muscle: string): (string | null)[] {
  const zones = [...container.querySelectorAll(`[data-muscle-id="${muscle}"]`)]
  if (zones.length === 0) throw new Error(`muscle absent de la silhouette : ${muscle}`)
  return zones.map((g) => g.getAttribute('data-role'))
}

test('accueil : les 16 groupes musculaires, seuls les pectoraux sont ouverts', () => {
  at('')
  expect(screen.getByRole('heading', { name: 'Programme' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Pectoraux/ })).toHaveAttribute('href', '#/programme?groupe=pectoraux')
  expect(screen.getByText('Dos').closest('[aria-disabled="true"]')).not.toBeNull()
  expect(screen.getAllByText(/bientôt/)).toHaveLength(15)
})

test('accueil : mention RepDB visible, avec son lien', () => {
  at('')
  expect(screen.getByRole('link', { name: 'Exercise data by RepDB (repdb.co)' })).toHaveAttribute('href', 'https://repdb.co')
})

test('groupe Pectoraux : le développé couché et ses 13 variantes', () => {
  at('groupe=pectoraux')
  expect(screen.getByRole('heading', { name: 'Pectoraux' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Développé couché/ })).toHaveAttribute('href', '#/programme?groupe=pectoraux&exo=developpe-couche')
  expect(screen.getByText('13 variantes')).toBeInTheDocument()
})

test('exercice sans variante choisie : la première, barre sur banc plat, avec ses deux images', () => {
  at('groupe=pectoraux&exo=developpe-couche')
  const chips = within(screen.getByRole('list', { name: 'Variantes' }))
  expect(chips.getAllByRole('link')).toHaveLength(13)
  expect(chips.getByRole('link', { name: 'Barre, banc plat' })).toHaveAttribute('aria-current', 'true')
  expect(chips.getByRole('link', { name: 'Smith, banc décliné' })).toHaveAttribute('href', '#/programme?groupe=pectoraux&exo=developpe-couche&v=smith-decline')
  expect(screen.getByRole('img', { name: 'Développé couché, Barre, banc plat : position de départ' })).toHaveAttribute('src', `${import.meta.env.BASE_URL}exos/bench-press-start.webp`)
  expect(document.querySelector('img.demo-end')).toHaveAttribute('src', `${import.meta.env.BASE_URL}exos/bench-press-peak.webp`)
  expect(screen.getByRole('link', { name: 'Exercise data by RepDB (repdb.co)' })).toBeInTheDocument()
})

test('prise serrée : triceps en muscle principal, pectoraux en secondaire, biceps non surligné', () => {
  const { container } = at('groupe=pectoraux&exo=developpe-couche&v=barre-serree')
  expect(roles(container, 'triceps_brachii').every((r) => r === 'primary')).toBe(true)
  expect(roles(container, 'pectoralis_major').every((r) => r === 'secondary')).toBe(true)
  expect(roles(container, 'biceps_brachii').every((r) => r === null)).toBe(true)
})

test('changer de variante efface les anciens surlignages', () => {
  const { container, rerender } = at('groupe=pectoraux&exo=developpe-couche&v=haltere-un-bras')
  expect(roles(container, 'serratus_anterior').every((r) => r === 'secondary')).toBe(true)
  rerender(<ProgrammePage params={new URLSearchParams('groupe=pectoraux&exo=developpe-couche&v=barre-plat')} />)
  expect(roles(container, 'serratus_anterior').every((r) => r === null)).toBe(true)
})

test('le conseil est à part, hors des étapes numérotées', () => {
  at('groupe=pectoraux&exo=developpe-couche')
  const steps = within(screen.getByRole('list', { name: 'Étapes' }))
  expect(steps.getAllByRole('listitem')).toHaveLength(5)
  expect(steps.queryByText(/Conseil/)).toBeNull()
  expect(screen.getByText(/^Conseil : pieds bien à plat au sol/)).toBeInTheDocument()
})

test('variante inconnue : la première', () => {
  at('groupe=pectoraux&exo=developpe-couche&v=inconnue')
  expect(screen.getByRole('link', { name: 'Barre, banc plat' })).toHaveAttribute('aria-current', 'true')
})

test('groupe ou exercice inconnu : la liste qui va avec', () => {
  at('groupe=inconnu&exo=developpe-couche')
  expect(screen.getByRole('heading', { name: 'Programme' })).toBeInTheDocument()
  at('groupe=pectoraux&exo=inconnu')
  expect(screen.getByRole('heading', { name: 'Pectoraux' })).toBeInTheDocument()
})
