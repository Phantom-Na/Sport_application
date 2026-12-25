import { expect, test } from '@playwright/test'
import { NONE, count, defects, open } from './sport'

test.use({ timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true })

const ride = (id: string, date: string, km: number, seconds: number, climb?: number, more = {}) => ({
  id, date, time: '14:00', meters: km * 1000, seconds, ...(climb ? { climb } : {}), weeklyGoalKm: 80, ...more,
})
/** Des nombres longs : trois chiffres de kilomètres et de mètres, plusieurs heures, et déjà cinq sommets. */
const RIDES = [
  ride('a', '2026-11-04', 180.25, 28_799, 3995), ride('b', '2026-11-20', 212.75, 36_605, 4870, { feeling: 'dur' }), ride('c', '2026-12-02', 58.45, 9660, 1870),
  ride('d', '2026-12-08', 20, 3600, undefined, { feeling: 'facile' }), ride('today', '2026-12-10', 142.55, 21_599, 4020, { feeling: 'normal' }),
]

test('noter une sortie depuis le Journal, franchir un sommet, revenir au Journal sans repasser par le formulaire', async ({ page }) => {
  await open(page, 390, { rides: [ride('old', '2026-12-08', 60, 10_800, 1400)] })
  await page.getByRole('link', { name: 'Noter une sortie à vélo' }).click()
  await page.getByLabel('Distance en kilomètres').fill('42,5')
  await page.getByLabel('Heures').fill('1')
  await page.getByLabel('Minutes').fill('48')
  await page.getByLabel('Secondes').fill('30')
  await page.getByLabel('Dénivelé positif en mètres').fill('520')
  await expect(page.getByRole('status', { name: 'Ta vitesse moyenne' })).toContainText('23,5')
  await expect(page.getByLabel('Départ')).toHaveValue('17:11')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  const party = page.getByRole('dialog', { name: 'Sommet atteint !' })
  await expect(party).toContainText('Puy de Dôme')
  await party.getByRole('button', { name: 'Continuer' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sortie enregistrée' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Ta montée' })).toContainText('Mont Ventoux')

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Jeudi 10 décembre' })).toBeVisible()
  const tile = page.getByRole('link', { name: /^Vélo · 42,5/ })
  await expect(tile).toContainText(/\+520.m/)
  await expect(page.locator('.line', { has: tile }).locator('.line-time')).toHaveText('17:11')
  await tile.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sortie du 10 décembre' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await count(page, 'rides')).toBe(2)
  expect(await count(page, 'runs')).toBe(0)
})

test('corriger une faute de dénivelé fait redescendre la montée', async ({ page }) => {
  await open(page, 390, { rides: [ride('old', '2026-12-08', 60, 10_800, 1700)] }, '#/programme/velo/sommets')
  await expect(page.getByRole('region', { name: 'Ta montée' })).toContainText('Mont Ventoux')
  await page.goto('./#/programme/velo')
  await page.getByRole('list', { name: 'Tes sorties' }).getByRole('link').click()
  await page.getByRole('link', { name: 'Modifier' }).click()
  await page.getByLabel('Dénivelé positif en mètres').fill('170')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sortie du 8 décembre' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Ta montée' })).toContainText('Puy de Dôme')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

for (const width of [320, 390]) {
  test(`à ${width} px, rien ne dépasse et tout se touche sur les écrans du vélo`, async ({ page }) => {
    await open(page, width, { rides: RIDES })
    await expect(page.getByRole('link', { name: /^Vélo · 142,55/ })).toBeVisible()
    expect(await defects(page), 'journal').toEqual(NONE)
    for (const [hash, title] of [
      ['#/programme', 'Sport'],
      ['#/programme/velo', 'Vélo'],
      ['#/programme/velo/sommets', 'Sommets'],
      ['#/programme/velo/noter?id=b', 'Modifier la sortie'],
      ['#/programme/velo/fin?id=b', 'Sortie du 20 novembre'],
      ['#/programme/velo/fin?id=today', 'Sortie du 10 décembre'],
    ]) {
      await page.goto(`./${hash}`)
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
      await expect(page.locator('main[aria-busy="true"]')).toHaveCount(0)
      expect(await defects(page), title).toEqual(NONE)
    }

    // Les trois records, puis les quatre chiffres du bilan, tiennent chacun sur une ligne.
    const tops = (selector: string) => page.locator(selector).evaluateAll((items) => new Set(items.map((i) => i.getBoundingClientRect().top)).size)
    expect(await tops('.run-stats strong')).toBe(1)
    await page.goto('./#/programme/velo')
    await expect(page.getByRole('list', { name: 'Tes records' }).getByRole('listitem')).toHaveCount(3)
    expect(await tops('.run-records > li')).toBe(1)

    await page.goto('./#/programme/velo/fin?id=today&nouveau=1')
    await expect(page.getByRole('dialog', { name: 'Sommet atteint !' })).toBeVisible()
    expect(await defects(page), 'fête').toEqual(NONE)
  })
}
