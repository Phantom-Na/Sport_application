import { currentRoute, navigate } from './router'

test('route par défaut', () => {
  location.hash = ''
  expect(currentRoute().path).toBe('/aujourdhui')
})

test('navigate change le hash', () => {
  navigate('/poids')
  expect(location.hash).toBe('#/poids')
})

test('paramètres de route', () => {
  navigate('/aujourdhui?d=2026-12-01')
  expect(currentRoute().path).toBe('/aujourdhui')
  expect(currentRoute().params.get('d')).toBe('2026-12-01')
})
