import { render, screen } from '@testing-library/react'
import { NBSP } from '../lib/text'
import { DuelBanner } from './DuelBanner'
import type { DuelData } from './duel'

const plain = (el: Element) => el.textContent!.replaceAll(NBSP, ' ')
const show = (today: string, data?: Partial<DuelData>) => {
  const { container } = render(<DuelBanner data={data && { pauses: [], days: [], ...data }} today={today} />)
  return container
}
const card = () => screen.getByRole('link')
const year = (container: Element) => parseFloat(container.querySelector<HTMLElement>('.bar-fill')!.style.width)

test("le premier jour : un défi de l'année, la pompe du jour et l'année devant soi", () => {
  const container = show('2027-01-01', {})
  expect(card()).toHaveAttribute('href', '#/programme/defi')
  expect(plain(card())).toBe('Défi de l’année 2027 Jour 1 sur 365› 0 / 1 pompe aujourd’hui Encore 1 pompe et ta vidéo avant 23 h 59 1er janvier 31 décembre')
  expect(year(container)).toBeCloseTo(0.3, 1)
})

test('la journée tenue annonce celle de demain', () => {
  const container = show('2027-07-01', { days: [{ date: '2027-07-01', sets: [100, 82], videoSent: true }] })
  expect(plain(card())).toContain('Jour 182 sur 365')
  expect(plain(card())).toContain('182 / 182 pompes aujourd’hui Journée tenue. Demain : 183 pompes')
  expect(year(container)).toBeCloseTo(49.9, 1)
})

test('en pause : les pompes à la reprise, et une fin repoussée sans fausse date', () => {
  const container = show('2027-02-20', { pauses: [{ from: '2027-02-15' }] })
  expect(plain(card())).toBe('Défi de l’année 2027 En pause› 46 pompes à la reprise En pause depuis le 15 février 1er janvier fin repoussée')
  expect(year(container)).toBeCloseTo(12.3, 1)
})

test('après une pause, le dernier jour est repoussé d’autant', () => {
  show('2027-03-01', { pauses: [{ from: '2027-02-15', to: '2027-02-20' }] })
  expect(plain(card())).toMatch(/1er janvier 5 janvier 2028$/)
})

test.each(['2026-12-31', '2028-01-01'])('rien en dehors du défi (%s)', (today) => {
  expect(show(today, {})).toBeEmptyDOMElement()
  expect(show(today)).toBeEmptyDOMElement()
})

test('garde sa place, sans rien montrer, tant que les données ne sont pas lues', () => {
  const container = show('2027-01-10')
  expect(container.querySelector('a')).not.toBeVisible()
  expect(screen.queryByRole('link')).toBeNull()
})
