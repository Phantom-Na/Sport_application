import { render, screen } from '@testing-library/react'
import { resetCiqualCache } from '../foods/foodsRepo'
import { AboutPage } from './AboutPage'

beforeEach(() => {
  resetCiqualCache()
  vi.unstubAllGlobals()
})

test('mention de la source CIQUAL avec sa version', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ version: '2020', foods: [] }) }))
  render(<AboutPage />)
  expect(
    await screen.findByText('Source des données nutritionnelles : Anses. Table de composition nutritionnelle des aliments Ciqual 2020.'),
  ).toBeInTheDocument()
})

test('mentions des illustrations RepDB et de la silhouette Open-Muscle-Map', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
  render(<AboutPage />)
  expect(screen.getByRole('link', { name: 'Exercise data by RepDB (repdb.co)' })).toHaveAttribute('href', 'https://repdb.co')
  expect(screen.getByText('Silhouette des muscles : Open-Muscle-Map, © 2026 PerspicaciousGuy, licence MIT.')).toBeInTheDocument()
  await screen.findByText(/\(table d'aliments non chargée\)/)
})

test('table non chargée', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
  render(<AboutPage />)
  expect(await screen.findByText(/\(table d'aliments non chargée\)/)).toBeInTheDocument()
})
